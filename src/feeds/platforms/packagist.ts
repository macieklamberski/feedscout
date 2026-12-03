import { endsWithAnyOf, parseUrl } from 'trousse'
import { packagist } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: extension-releases, new-extensions, releases, vendor.
// Handler needed for: new-packages, new-releases.

export type PackagistUrl =
  | { kind: 'package'; vendor: string; name: string }
  | { kind: 'vendor'; vendor: string }
  | { kind: 'extensions' }
  | { kind: 'home' }

const feeds = withHintLabels(packagist.feeds)

export const parsePackagistUrl = (url: string): PackagistUrl | undefined => {
  const parsedUrl = parseUrl(url)

  // The JSON API sits under the same paths, such as /packages/list.json.
  if (!parsedUrl || endsWithAnyOf(parsedUrl.pathname, '.json')) {
    return
  }

  const page = packagist.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'package') {
    return { kind: 'package', vendor: page.values.vendor, name: page.values.name }
  }

  if (page.key === 'vendor') {
    return { kind: 'vendor', vendor: page.values.vendor }
  }

  // Every other page, the home page included, advertises the two site-wide feeds.
  return { kind: page.key }
}

export const packagistHandler: PlatformHandler = {
  match: (url) => {
    return parsePackagistUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePackagistUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = packagist.pages.readUrl(url)?.rawValues

    // Every page gets the site-wide feeds after its own, the extension pages included, which do
    // not link them.
    if (parsed.kind === 'package') {
      const params = { vendor: parsed.vendor, name: parsed.name }

      return [
        feeds.getFeedEntry('releases', { values: params, rawValues, format: 'rss' }),
        feeds.getFeedEntry('releases', { values: params, rawValues, format: 'atom' }),
        feeds.getFeedEntry('new-packages', { format: 'rss' }),
        feeds.getFeedEntry('new-packages', { format: 'atom' }),
        feeds.getFeedEntry('new-releases', { format: 'rss' }),
        feeds.getFeedEntry('new-releases', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'vendor') {
      return [
        feeds.getFeedEntry('vendor', {
          values: { vendor: parsed.vendor },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('vendor', {
          values: { vendor: parsed.vendor },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('new-packages', { format: 'rss' }),
        feeds.getFeedEntry('new-packages', { format: 'atom' }),
        feeds.getFeedEntry('new-releases', { format: 'rss' }),
        feeds.getFeedEntry('new-releases', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'extensions') {
      return [
        feeds.getFeedEntry('new-extensions', { format: 'rss' }),
        feeds.getFeedEntry('new-extensions', { format: 'atom' }),
        feeds.getFeedEntry('extension-releases', { format: 'rss' }),
        feeds.getFeedEntry('extension-releases', { format: 'atom' }),
        feeds.getFeedEntry('new-packages', { format: 'rss' }),
        feeds.getFeedEntry('new-packages', { format: 'atom' }),
        feeds.getFeedEntry('new-releases', { format: 'rss' }),
        feeds.getFeedEntry('new-releases', { format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('new-packages', { format: 'rss' }),
      feeds.getFeedEntry('new-packages', { format: 'atom' }),
      feeds.getFeedEntry('new-releases', { format: 'rss' }),
      feeds.getFeedEntry('new-releases', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
