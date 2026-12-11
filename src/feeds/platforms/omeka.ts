import { isAnyOf, isHostOf, parseUrl } from 'trousse'
import { omeka } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  composeHint,
  type Element,
  findElement,
  hasMarker,
  repairAndResolveUrl,
} from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type OmekaPage =
  | { kind: 'browse'; base: Array<string>; query: OmekaBrowseQuery }
  | { kind: 'item'; base: Array<string>; id: string }
  | { kind: 'tag'; base: Array<string>; tag: string }
  | { kind: 'page'; base: Array<string> }

type OmekaUrlPage = NonNullable<ReturnType<typeof omeka.pages.readUrl>>
type OmekaBrowseQuery = NonNullable<Extract<OmekaUrlPage, { key: 'browse' }>['values']['query']>

const browseFormats = ['rss', 'atom'] as const

const feeds = withHintLabels(omeka.feeds)

// Omeka Classic serves plugin views and core scripts from under the install root, as in
// `/biblioteca/plugins/ExhibitBuilder/views/public/css/exhibits.css`.
const readAsset = (element: Element, url: string | undefined): OmekaUrlPage | undefined => {
  const href = element.name === 'script' ? element.attribs.src : element.attribs.href

  if (!isAnyOf(element.name, ['link', 'script']) || !href) {
    return
  }

  const asset = omeka.pages.readUrl(repairAndResolveUrl(href, url) ?? '', { isAnyHost: true })

  if (asset?.key !== 'asset') {
    return
  }

  return asset
}

const findAsset = (
  content: string | undefined,
  url: string | undefined,
): OmekaUrlPage | undefined => {
  const element = findElement(content, (element) => readAsset(element, url) !== undefined)

  if (!element) {
    return
  }

  return readAsset(element, url)
}

export const isOmekaHtml = (content: string, url?: string): boolean => {
  return findAsset(content, url) !== undefined
}

export const getOmekaPage = (url: string, content: string | undefined): OmekaPage | undefined => {
  const parsedUrl = parseUrl(url)
  const asset = findAsset(content, url)

  if (!parsedUrl || !asset || !isHostOf(parsedUrl, asset.values.host)) {
    return
  }

  const rawBase = asset.rawValues?.base
  const rootPath = (Array.isArray(rawBase) ? rawBase : []).map((segment) => `/${segment}`).join('')
  const page = omeka.pages.readUrl(url, { isAnyHost: true, base: rootPath })

  if (!page) {
    return
  }

  const base = page.values.base ?? []

  if (page.key === 'item') {
    return { kind: 'item', base, id: page.values.id }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', base, tag: page.values.tag }
  }

  if (page.key !== 'browse' || !page.values.query) {
    return { kind: 'page', base }
  }

  return { kind: 'browse', base, query: page.values.query }
}

export const omekaHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isOmekaHtml }, url)) {
      return false
    }

    return getOmekaPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getOmekaPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base } = page

    if (page.kind === 'browse') {
      const values = { base, query: page.query }
      const entries: Array<DiscoverUriEntry> = []

      for (const format of browseFormats) {
        const uri = pageFeeds.getFeedUrl('items', { values, format })
        // The table builds every browse feed as `items` and reads one with a filter as
        // `filtered-items`.
        const feedKey = omeka.feeds.readUrl(uri ?? '', { isAnyHost: true, base })?.key ?? 'items'

        if (uri) {
          entries.push({ uri, hint: composeHint(`omeka:${feedKey}`, format) })
        }
      }

      return entries
    }

    if (page.kind === 'tag') {
      const values = { base, tag: page.tag }
      const rawValues = omeka.pages.readUrl(url, { isAnyHost: true, base })?.rawValues

      return [
        pageFeeds.getFeedEntry('filtered-items', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('filtered-items', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('items', { values: { base }, format: 'rss' }),
        pageFeeds.getFeedEntry('items', { values: { base }, format: 'atom' }),
      ]
    }

    if (page.kind === 'item') {
      return [
        pageFeeds.getFeedEntry('item', { values: { base, id: page.id }, format: 'atom' }),
        pageFeeds.getFeedEntry('items', { values: { base }, format: 'rss' }),
        pageFeeds.getFeedEntry('items', { values: { base }, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('items', { values: { base }, format: 'rss' }),
      pageFeeds.getFeedEntry('items', { values: { base }, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
