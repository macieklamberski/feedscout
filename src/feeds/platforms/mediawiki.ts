import { execOn } from 'trousse'
import { mediawiki } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: recent-changes.
// Handler needed for: history.

export type MediawikiPage = { base?: Array<string>; pageName?: string }

const pageNameRegex = /"wgPageName":("(?:[^"\\]|\\.)*")/
const namespaceNumberRegex = /"wgNamespaceNumber":(-?\d+)/

const feeds = withHintLabels(mediawiki.feeds)

// Core prints the RSD link to `api.php` in every page head, whatever the skin.
const getRsdUrl = (
  content: string | undefined,
  url: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    if (element.name !== 'link' || element.attribs.rel !== 'EditURI') {
      return false
    }

    const rsdUrl = repairAndResolveUrl(element.attribs.href ?? '', url, resolveUrlFn)

    return mediawiki.pages.readUrl(rsdUrl ?? '', { isAnyHost: true })?.key === 'rsd'
  })

  return repairAndResolveUrl(link?.attribs.href ?? '', url, resolveUrlFn)
}

export const isMediawikiHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): boolean => {
  return getRsdUrl(content, url, resolveUrlFn) !== undefined
}

// Core prints the page's config into `RLCONF` in every page head, whatever the URL rewriting.
// Special (-1) and Media (-2) are virtual namespaces with no revisions, so no history feed.
const getPageName = (content: string | undefined): string | undefined => {
  const namespaceNumber = execOn(namespaceNumberRegex, content)?.[1]

  if (namespaceNumber && Number(namespaceNumber) < 0) {
    return
  }

  const pageName = execOn(pageNameRegex, content)?.[1]

  if (!pageName) {
    return
  }

  return JSON.parse(pageName)
}

const getMediawikiPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): MediawikiPage | undefined => {
  // The RSD link is often protocol-relative and names the wiki's canonical server, so only its
  // path is kept.
  const rsd = mediawiki.pages.readUrl(getRsdUrl(content, url, resolveUrlFn) ?? '', {
    isAnyHost: true,
  })

  if (!rsd) {
    return
  }

  return { base: rsd.values.base, pageName: getPageName(content) }
}

export const mediawikiHandler: PlatformHandler = {
  match: (url, content, headers, resolveUrlFn) => {
    return hasMarker(content, headers, { html: isMediawikiHtml }, url, resolveUrlFn)
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getMediawikiPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const params = { base: page.base, title: page.pageName }

    if (!page.pageName) {
      return [pageFeeds.getFeedEntry('recent-changes', { values: params, format: 'atom' })]
    }

    return [
      pageFeeds.getFeedEntry('history', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('recent-changes', { values: params, format: 'atom' }),
    ]
  },
}
