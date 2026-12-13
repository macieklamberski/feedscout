import { execOn } from 'trousse'
import { dokuwiki } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: namespace-pages, recent-changes.
// Handler needed for: namespace.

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
  url: string,
  content?: string,
  headers?: Headers,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const startLink = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'start'
  })
  const startUrl = startLink?.attribs.href
    ? repairAndResolveUrl(startLink.attribs.href, url, resolveUrlFn)
    : undefined

  if (startUrl) {
    return startUrl
  }

  const cookiePath = execOn(sessionCookiePathRegex, headers?.get('set-cookie'))?.[1]

  if (!cookiePath) {
    return
  }

  return repairAndResolveUrl(cookiePath, url, resolveUrlFn)
}

const getDokuwikiPage = (
  url: string,
  content?: string,
  headers?: Headers,
  resolveUrlFn?: DiscoverResolveUrlFn,
): DokuwikiPage => {
  const installUrl = getInstallUrl(url, content, headers, resolveUrlFn)

  return {
    base: dokuwiki.pages.readUrl(installUrl ?? '', { isAnyHost: true })?.values.base,
    // The core template prints the page's namespace as `var NS`, whatever the URL rewriting.
    namespace: execOn(namespaceRegex, content)?.[1],
  }
}

export const dokuwikiHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { headers: isDokuwikiHeaders }, url)
  },

  resolve: (url, { content, headers, resolveUrlFn } = {}) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // The install root keeps the page's origin, wherever the start link points.
    const { base, namespace } = getDokuwikiPage(url, content, headers, resolveUrlFn)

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
