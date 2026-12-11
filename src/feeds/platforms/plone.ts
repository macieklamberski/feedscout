import { anyWordMatchesAnyOf, parseUrl } from 'trousse'
import { plone } from 'urlatlas'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { type Element, findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type PlonePage =
  | { kind: 'search'; site: PlatformSite; query: string }
  | { kind: 'site'; site: PlatformSite }
  | { kind: 'folder'; folderUrl: string }

const portalTypeRegex = /^portaltype-/
const errorTemplateRegex = /^template-(?:default_)?error_message/
const trailingSlashRegex = /\/$/

// Content types that hold no items, so Plone serves no syndication feed for them.
const itemPortalTypes = [
  'portaltype-document',
  'portaltype-event',
  'portaltype-file',
  'portaltype-image',
  'portaltype-link',
  'portaltype-news-item',
]

const feeds = withHintLabels(plone.feeds)

const findBody = (content: string | undefined) => {
  return findElement(content, (element) => {
    return element.name === 'body'
  })
}

// Every classic Plone template prints the content type as a body class. Volto prints none.
export const isPloneHtml = (content: string): boolean => {
  return anyWordMatchesAnyOf(findBody(content)?.attribs.class ?? '', [portalTypeRegex])
}

// Plone 4 prints no `data-portal-url`, and its search link names the portal.
const getPortalUrl = (
  content: string | undefined,
  body: Element | undefined,
): string | undefined => {
  const portalUrl = body?.attribs['data-portal-url']

  if (portalUrl) {
    return portalUrl
  }

  const searchLink = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'search'
  })
  const searchPage = plone.pages.readUrl(searchLink?.attribs.href ?? '', { isAnyHost: true })

  if (searchPage?.key !== 'search') {
    return
  }

  return plone.pages.buildUrl('site', searchPage.values)
}

// Plone 5 and later print the context URL on the body, Plone 4 as `<base>`. The search page links
// `search_rss` with its own query string, and a folder or collection links its syndication feeds
// under the context URL, which a default page or a view name leaves out.
export const getPlonePage = (url: string, content: string | undefined): PlonePage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const body = findBody(content)
  const baseElement = findElement(content, (element) => {
    return element.name === 'base'
  })
  const portalUrl = getPortalUrl(content, body)
  const contextUrl = (body?.attribs['data-base-url'] ?? baseElement?.attribs.href)?.replace(
    trailingSlashRegex,
    '',
  )

  // An error page prints the portal type of the nearest existing context.
  if (anyWordMatchesAnyOf(body?.attribs.class ?? '', [errorTemplateRegex])) {
    return
  }

  // A portal URL that is not a URL leaves the site at the search page's root or the page's origin.
  const portalSite = portalUrl ? readPlatformSite(plone.pages, portalUrl) : undefined
  const searchPage = plone.pages.readUrl(url, { isAnyHost: true })

  if (searchPage?.key === 'search') {
    const { scheme, host, base = [] } = searchPage.values
    const site = portalSite ?? { scheme, host, base }

    return { kind: 'search', site, query: parsedUrl.search.slice(1) }
  }

  const siteUrl = portalUrl ?? parsedUrl.origin
  const pageUrl = `${parsedUrl.origin}${parsedUrl.pathname}`.replace(trailingSlashRegex, '')

  // The site root links the site feeds even when a document is its default page.
  if (pageUrl === siteUrl || contextUrl === siteUrl) {
    const originSite = { scheme: parsedUrl.protocol.slice(0, -1), host: parsedUrl.host, base: [] }

    return { kind: 'site', site: portalSite ?? originSite }
  }

  if (!contextUrl || anyWordMatchesAnyOf(body?.attribs.class ?? '', itemPortalTypes)) {
    return
  }

  return { kind: 'folder', folderUrl: contextUrl }
}

export const ploneHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isPloneHtml }, url)) {
      return false
    }

    return getPlonePage(url, content) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getPlonePage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.kind === 'search') {
      const searchPage = plone.pages.readUrl(url, { isAnyHost: true })
      const query = searchPage?.key === 'search' ? searchPage.values.query : undefined

      return [pageFeeds.getFeedEntry('search', { values: { ...page.site, query } })]
    }

    if (page.kind === 'site') {
      const params = page.site

      return [
        pageFeeds.getFeedEntry('site', { values: params, format: 'rdf' }),
        pageFeeds.getFeedEntry('site', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('site', { values: params, format: 'atom' }),
      ]
    }

    // The whole context path is the folder, so it is read as the site base and built as its path.
    const folder = plone.pages.readUrl(page.folderUrl, {
      isAnyHost: true,
      base: parseUrl(page.folderUrl)?.pathname,
    })

    if (!folder) {
      return []
    }

    const { scheme, host, base: path } = folder.values
    const params = { scheme, host, path }
    const rawValues = { path: folder.rawValues?.base }

    return [
      pageFeeds.getFeedEntry('folder', { values: params, rawValues, format: 'rdf' }),
      pageFeeds.getFeedEntry('folder', { values: params, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('folder', { values: params, rawValues, format: 'atom' }),
    ]
  },
}
