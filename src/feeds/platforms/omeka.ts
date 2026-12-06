import { isAnyOf, isHostOf, parseUrl, resolveUrl } from 'trousse'
import { omeka } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint, type Element, findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type OmekaPage =
  | { kind: 'browse'; base: Array<string>; query: string }
  | { kind: 'item'; base: Array<string>; id: string }
  | { kind: 'tag'; base: Array<string>; tag: string }
  | { kind: 'page'; base: Array<string> }

// Omeka drops these from the browse query when it prints the page's feed links.
const excludedQueryParams = ['page', 'submit_search', 'output']
// A sorted feed stays the items feed, so these do not make a browse query a filter either.
const sortQueryParams = ['sort_dir', 'sort_field']

const feeds = withHintLabels(omeka.feeds)

const getBrowseQuery = (searchParams: URLSearchParams): string => {
  const queryParams = new URLSearchParams()

  for (const [name, value] of searchParams) {
    if (!isAnyOf(name, excludedQueryParams)) {
      queryParams.append(name, value)
    }
  }

  return queryParams.toString()
}

const hasFilter = (searchParams: URLSearchParams): boolean => {
  return [...searchParams.keys()].some((name) => {
    return !isAnyOf(name, excludedQueryParams) && !isAnyOf(name, sortQueryParams)
  })
}

type OmekaUrlPage = NonNullable<ReturnType<typeof omeka.pages.readUrl>>

// Omeka Classic serves plugin views and core scripts from under the install root, as in
// `/biblioteca/plugins/ExhibitBuilder/views/public/css/exhibits.css`.
const readAsset = (element: Element, url: string | undefined): OmekaUrlPage | undefined => {
  const href = element.name === 'script' ? element.attribs.src : element.attribs.href

  if (!isAnyOf(element.name, ['link', 'script']) || !href) {
    return
  }

  const asset = omeka.pages.readUrl(resolveUrl(href, url) ?? '', { isAnyHost: true })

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

  const query = getBrowseQuery(parsedUrl.searchParams)

  if (page.key !== 'browse' || !query) {
    return { kind: 'page', base }
  }

  return { kind: 'browse', base, query }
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
      const browseUrl = omeka.pages.forSite(url)?.buildUrl('browse', { base })

      if (!browseUrl) {
        return []
      }

      const key = hasFilter(new URLSearchParams(page.query))
        ? 'omeka:filtered-items'
        : 'omeka:items'

      return [
        { uri: `${browseUrl}?${page.query}&output=rss2`, hint: composeHint(key, 'rss') },
        { uri: `${browseUrl}?${page.query}&output=atom`, hint: composeHint(key, 'atom') },
      ]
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
