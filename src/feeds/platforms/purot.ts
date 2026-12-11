import { isHostOf } from 'trousse'
import { purot } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: page-activity, page-changes, page-discussions, recent-changes.
// Handler needed for: recent-discussions, recent-page-changes.

export type PurotUrl = { kind: 'wiki'; wiki: string }

export type PurotPage =
  | { kind: 'wiki'; wiki: string }
  | { kind: 'page'; wiki: string; page: string }

const feeds = withHintLabels(purot.feeds)

export const parsePurotUrl = (url: string): PurotUrl | undefined => {
  const wiki = purot.pages.readUrl(url)?.values.wiki

  if (!wiki) {
    return
  }

  return { kind: 'wiki', wiki }
}

// A profile page links its user's feeds even when it answers "User not found", and a real profile
// redirects to the home page, so only a page changes link on the page's host names a page.
const readPageLink = (
  href: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const feed = purot.feeds.readUrl(repairAndResolveUrl(href ?? '', url, resolveUrlFn) ?? '')

  if (feed?.key !== 'page-changes' || !isHostOf(url, feed.values.host)) {
    return
  }

  return feed.values.page
}

// A made-up page id answers the whole wiki's changes, so the page comes from its own feed link,
// which also spells the id the way the wiki does for a url in another case.
export const getPurotPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): PurotPage | undefined => {
  const parsed = parsePurotUrl(url)

  if (!parsed) {
    return
  }

  const link = findElement(content, (element) => {
    return (
      element.name === 'link' && readPageLink(element.attribs.href, url, resolveUrlFn) !== undefined
    )
  })
  const page = readPageLink(link?.attribs.href, url, resolveUrlFn)

  if (!page) {
    return parsed
  }

  return { kind: 'page', wiki: parsed.wiki, page }
}

export const purotHandler: PlatformHandler = {
  match: (url) => {
    return parsePurotUrl(url) !== undefined
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getPurotPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.kind === 'page') {
      const params = { page: page.page }

      return [
        pageFeeds.getFeedEntry('page-changes', { values: params }),
        pageFeeds.getFeedEntry('page-discussions', { values: params }),
        pageFeeds.getFeedEntry('page-activity', { values: params }),
        pageFeeds.getFeedEntry('recent-changes'),
        pageFeeds.getFeedEntry('recent-page-changes'),
        pageFeeds.getFeedEntry('recent-discussions'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('recent-changes'),
      pageFeeds.getFeedEntry('recent-page-changes'),
      pageFeeds.getFeedEntry('recent-discussions'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
