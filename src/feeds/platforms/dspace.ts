import { anyWordMatchesAnyOf, isAnyOf, isString, parseJson } from 'trousse'
import { dspace } from 'urlatlas'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils/feeds.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import {
  findElement,
  findElements,
  getMetaContent,
  getScriptText,
  hasElementWithId,
  readLinkAttribute,
} from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: collection, community.
// Handler needed for: site.

type LegacyFormat = 'atom' | 'rdf' | 'rss'

type LegacyKind = 'legacyCollection' | 'legacyCommunity' | 'legacyHome'

type TransferState = {
  APP_CONFIG_STATE?: { rest?: { baseUrl?: unknown } }
}

type LegacyFeed = { uri: string; format: LegacyFormat }

type LegacyLink = LegacyFeed & { scope: string; title?: string }

export type DspacePage =
  | { kind: 'collection'; rest?: PlatformSite; uuid: string }
  | { kind: 'community'; rest?: PlatformSite; uuid: string }
  | { kind: 'home'; rest?: PlatformSite }
  | { kind: LegacyKind; feeds: Array<LegacyFeed> }

const transferStateEntityRegex = /&([aglqs]);/g
const generatorRegex = /^DSpace\b/
const hostUrlRegex = /^(?:[a-z][\d+.a-z-]*:|\/\/)/i

// Angular before 16 escapes the transfer state with these entities, and later versions print JSON.
const transferStateEntities: Record<string, string> = {
  a: '&',
  g: '>',
  l: '<',
  q: '"',
  s: "'",
}

// The JSPUI titles a scoped link with the kind in fixed English, and the XMLUI names the page's
// viewer.
const legacyScopes: Array<{ kind: LegacyKind; title: string; viewerId: string }> = [
  {
    kind: 'legacyCollection',
    title: 'Items in Collection',
    viewerId: 'aspect_artifactbrowser_CollectionViewer_div_collection-home',
  },
  {
    kind: 'legacyCommunity',
    title: 'Items in Community',
    viewerId: 'aspect_artifactbrowser_CommunityViewer_div_community-home',
  },
]

const legacyKeys: Record<LegacyKind, string> = {
  legacyCollection: 'dspace:collection',
  legacyCommunity: 'dspace:community',
  legacyHome: 'dspace:site',
}

const feeds = withHintLabels(dspace.feeds)

// The Angular UI of DSpace 7 and later renders every page inside this root element.
export const isDspaceHtml = (content: string): boolean => {
  return findElement(content, (element) => element.name === 'ds-app') !== undefined
}

// The JSPUI of DSpace 4 to 6 links this stylesheet from its page header template. Older JSPUI
// releases carry only the generator meta, which is opt-in, so the DSpace feed links the page must
// carry are the second marker.
export const isLegacyDspaceHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  if (hasRowText(content, readLink, dspace.pages, 'asset')) {
    const stylesheet = findElement(content, (element) => {
      if (element.name !== 'link') {
        return false
      }

      const stylesheetUrl = readLinkAttribute(element, 'href', readLink)

      return dspace.pages.readUrl(stylesheetUrl ?? '', { isAnyHost: true })?.key === 'asset'
    })

    if (stylesheet) {
      return true
    }
  }

  return generatorRegex.test(getMetaContent(content, 'generator') ?? '')
}

// The XMLUI of DSpace 6 and older runs on Apache Cocoon, and other Cocoon apps send the header too.
export const isLegacyDspaceHeaders = (headers: Headers): boolean => {
  return headers.has('x-cocoon-version')
}

// DSpace 6 and older links its feeds on the home, community and collection pages.
const getLegacyLinks = (content: string, readLink: ReadLinkFn): Array<LegacyLink> => {
  const links = findElements(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate'])
  })
  const legacyLinks: Array<LegacyLink> = []

  for (const link of links) {
    // The table reads a printed link in any case, and its main URL is lowercase, the spelling
    // legacy installs serve.
    const href = readLinkAttribute(link, 'href', readLink) ?? ''
    const feed = dspace.feeds.readUrl(href, { isAnyHost: true })
    const format = feed?.row.variant === 'legacy' ? feed.row.format : undefined
    const uri = format && dspace.feeds.getMainFeedUrl(href, { isAnyHost: true })

    if (!feed || !format || !uri) {
      continue
    }

    legacyLinks.push({ uri, format, scope: feed.key, title: link.attribs.title })
  }

  return legacyLinks
}

// A page links the feeds of one scope only, so the first link decides the kind.
const getLegacyPage = (content: string, links: Array<LegacyLink>): DspacePage | undefined => {
  const [link] = links
  const feeds = links.map(({ uri, format }) => ({ uri, format }))

  if (isAnyOf(link.scope, 'site')) {
    return { kind: 'legacyHome', feeds }
  }

  for (const scope of legacyScopes) {
    if (link.title === scope.title || hasElementWithId(content, scope.viewerId)) {
      return { kind: scope.kind, feeds }
    }
  }
}

// A made-up collection or community id still renders the app shell, with this element in place
// of the page, and the search feed answers an unknown scope with the site feed.
const isNotFoundHtml = (content: string | undefined): boolean => {
  return findElement(content, (element) => element.name === 'ds-pagenotfound') !== undefined
}

// The REST API, which serves the feeds, can sit on another host than the UI, so the page's
// config names it. A page rendered without its config takes the table's default `/server`.
const getRestSite = (
  content: string | undefined,
  readLink: ReadLinkFn,
): PlatformSite | undefined => {
  const text = content ? getScriptText(content, 'dspace-angular-state') : undefined

  if (!text) {
    return
  }

  const json = text.replace(transferStateEntityRegex, (entity, code) => {
    return transferStateEntities[code] ?? entity
  })
  const value = parseJson<TransferState>(json)?.APP_CONFIG_STATE?.rest?.baseUrl

  // A REST url with no scheme and no host names no API host, so the page takes the default.
  if (!isString(value) || !hostUrlRegex.test(value)) {
    return
  }

  const baseUrl = readLink(value)

  if (!baseUrl) {
    return
  }

  let end = baseUrl.length

  // A regex for the trailing slashes rescans every slash run in a page-supplied value.
  while (baseUrl.endsWith('/', end)) {
    end--
  }

  return readPlatformSite(dspace.pages, baseUrl.slice(0, end))
}

export const getDspacePage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): DspacePage | undefined => {
  const legacyLinks = content && !isDspaceHtml(content) ? getLegacyLinks(content, readLink) : []

  if (content && legacyLinks.length > 0) {
    return getLegacyPage(content, legacyLinks)
  }

  const rest = getRestSite(content, readLink)
  const urlPage = dspace.pages.readUrl(url, { isAnyHost: true })

  if (!urlPage || urlPage.key === 'home' || urlPage.key === 'asset' || isNotFoundHtml(content)) {
    return { kind: 'home', rest }
  }

  return { kind: urlPage.key, rest, uuid: urlPage.values.uuid }
}

export const dspaceHandler: PlatformHandler = {
  match: (url, { content, headers, ...context } = {}) => {
    if (hasMarker(content, headers, { html: isDspaceHtml })) {
      return true
    }

    const legacyMarkers = { html: isLegacyDspaceHtml, headers: isLegacyDspaceHeaders }

    if (!content || !hasMarker(content, headers, legacyMarkers, getReadLink(url, context))) {
      return false
    }

    const page = getDspacePage(url, content, getReadLink(url, context))

    return page !== undefined && 'feeds' in page
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = getDspacePage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if ('feeds' in page) {
      return page.feeds.map((feed) => {
        return { uri: feed.uri, hint: composeHint(legacyKeys[page.kind], feed.format) }
      })
    }

    const { rest } = page
    const variant = rest ? undefined : 'server'
    const params = { ...rest }

    if (page.kind === 'collection') {
      const values = { ...params, uuid: page.uuid }

      return [
        pageFeeds.getFeedEntry('collection', { values, format: 'atom', variant }),
        pageFeeds.getFeedEntry('collection', { values, format: 'rss', variant }),
        pageFeeds.getFeedEntry('site', { values: params, format: 'atom', variant }),
        pageFeeds.getFeedEntry('site', { values: params, format: 'rss', variant }),
      ]
    }

    if (page.kind === 'community') {
      const values = { ...params, uuid: page.uuid }

      return [
        pageFeeds.getFeedEntry('community', { values, format: 'atom', variant }),
        pageFeeds.getFeedEntry('community', { values, format: 'rss', variant }),
        pageFeeds.getFeedEntry('site', { values: params, format: 'atom', variant }),
        pageFeeds.getFeedEntry('site', { values: params, format: 'rss', variant }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('site', { values: params, format: 'atom', variant }),
      pageFeeds.getFeedEntry('site', { values: params, format: 'rss', variant }),
    ]
  },
}
