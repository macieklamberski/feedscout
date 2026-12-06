import { packagist } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: extension-releases, new-extensions, releases, vendor.
// Handler needed for: new-packages, new-releases.

const feeds = withHintLabels(packagist.feeds)

export const packagistHandler: PlatformHandler = {
  match: (url) => {
    return packagist.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = packagist.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    // Every page gets the site-wide feeds after its own, the home page and the extension pages
    // included, which do not link them.
    if (page.key === 'package') {
      return [
        feeds.getFeedEntry('releases', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('releases', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('new-packages', { format: 'rss' }),
        feeds.getFeedEntry('new-packages', { format: 'atom' }),
        feeds.getFeedEntry('new-releases', { format: 'rss' }),
        feeds.getFeedEntry('new-releases', { format: 'atom' }),
      ]
    }

    if (page.key === 'vendor') {
      return [
        feeds.getFeedEntry('vendor', {
          values,
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('vendor', {
          values,
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('new-packages', { format: 'rss' }),
        feeds.getFeedEntry('new-packages', { format: 'atom' }),
        feeds.getFeedEntry('new-releases', { format: 'rss' }),
        feeds.getFeedEntry('new-releases', { format: 'atom' }),
      ]
    }

    if (page.key === 'extensions') {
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
