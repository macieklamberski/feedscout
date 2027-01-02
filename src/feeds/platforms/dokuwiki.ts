import { anyWordMatchesAnyOf, execOn } from 'trousse'
import { dokuwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: recent-changes.
// Handler needed for: namespace, namespace-pages.

export type DokuwikiPage = { base?: Array<string>; namespace?: string }

const namespaceRegex = /var NS='([^']+)'/
const sessionCookiePathRegex = /(?:^|,)\s*DokuWiki=[^,]*?;\s*path=([^;,\s]+)/i

const feeds = withHintLabels(dokuwiki.feeds)

export const isDokuwikiHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('DokuWiki')
}

// The core template prints the install root as `<link rel="start">`, and the session cookie is
// scoped to it unless the `cookiedir` option moves it.
const getInstallUrl = (
  content: string | undefined,
  headers: Headers | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const startLink = findElement(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['start'])
  })
  const startUrl = readLinkAttribute(startLink, 'href', readLink)

  if (startUrl) {
    return startUrl
  }

  const cookiePath = execOn(sessionCookiePathRegex, headers?.get('set-cookie'))?.[1]

  return readLink(cookiePath)
}

const getDokuwikiPage = (
  content: string | undefined,
  headers: Headers | undefined,
  readLink: ReadLinkFn,
): DokuwikiPage => {
  const installUrl = getInstallUrl(content, headers, readLink)

  return {
    base: dokuwiki.pages.readUrl(installUrl ?? '', { isAnyHost: true })?.values.base,
    // The core template prints the page's namespace as `var NS`, whatever the URL rewriting.
    namespace: execOn(namespaceRegex, content)?.[1],
  }
}

export const dokuwikiHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { headers: isDokuwikiHeaders })
  },

  resolve: (url, { content, headers, ...context } = {}) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // The install root keeps the page's origin, wherever the start link points.
    const { base, namespace } = getDokuwikiPage(content, headers, getReadLink(url, context))

    if (namespace) {
      return [
        pageFeeds.getFeedEntry('namespace', { values: { base, namespace } }),
        pageFeeds.getFeedEntry('namespace-pages', { values: { base, namespace } }),
        pageFeeds.getFeedEntry('recent-changes', { values: { base } }),
      ]
    }

    return [pageFeeds.getFeedEntry('recent-changes', { values: { base } })]
  },
}
