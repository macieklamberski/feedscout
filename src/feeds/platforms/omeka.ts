import { isAnyOf, isHostOf, parseUrl, resolveUrl } from 'trousse'
import { omeka } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint, type Element, findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type OmekaPage =
  | { kind: 'browse'; rootUrl: string; query: string }
  | { kind: 'item'; rootUrl: string; id: string }
  | { kind: 'tag'; rootUrl: string; tag: string }
  | { kind: 'page'; rootUrl: string }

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

  const rootUrl = `${parsedUrl.origin}${rootPath}`

  if (page.key === 'item') {
    return { kind: 'item', rootUrl, id: page.values.id }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', rootUrl, tag: page.values.tag }
  }

  const query = getBrowseQuery(parsedUrl.searchParams)

  if (page.key !== 'browse' || !query) {
    return { kind: 'page', rootUrl }
  }

  return { kind: 'browse', rootUrl, query }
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

    if (!page) {
      return []
    }

    if (page.kind === 'browse') {
      const browseUrl = `${page.rootUrl}/items/browse`
      const key = hasFilter(new URLSearchParams(page.query))
        ? 'omeka:filtered-items'
        : 'omeka:items'

      return [
        { uri: `${browseUrl}?${page.query}&output=rss2`, hint: composeHint(key, 'rss') },
        { uri: `${browseUrl}?${page.query}&output=atom`, hint: composeHint(key, 'atom') },
      ]
    }

    if (page.kind === 'tag') {
      const values = { root: page.rootUrl, tag: page.tag }
      const rawValues = omeka.pages.readUrl(url, { isAnyHost: true })?.rawValues

      return [
        feeds.getFeedEntry('filtered-items', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('filtered-items', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('items', { values: { root: page.rootUrl }, format: 'rss' }),
        feeds.getFeedEntry('items', { values: { root: page.rootUrl }, format: 'atom' }),
      ]
    }

    if (page.kind === 'item') {
      return [
        feeds.getFeedEntry('item', { values: { root: page.rootUrl, id: page.id }, format: 'atom' }),
        feeds.getFeedEntry('items', { values: { root: page.rootUrl }, format: 'rss' }),
        feeds.getFeedEntry('items', { values: { root: page.rootUrl }, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('items', { values: { root: page.rootUrl }, format: 'rss' }),
      feeds.getFeedEntry('items', { values: { root: page.rootUrl }, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
