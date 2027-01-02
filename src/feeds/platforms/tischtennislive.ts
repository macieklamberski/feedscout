import { isHostOf, parseResolvedUrl, type ResolvedUrl } from 'trousse'
import { tischtennislive } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: dates, documents, news, tournaments.

export type TischtennislivePage =
  { kind: 'association' } | { kind: 'group'; group: string } | { kind: 'league'; league: string }

const feeds = withHintLabels(tischtennislive.feeds)

// A results feed answers 200 to any id, and a made-up group id with another group's matches, so
// the id is read from the feed link the page prints and never from the page url.
export const getTischtennislivePage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): TischtennislivePage | undefined => {
  if (!tischtennislive.pages.readUrl(url)) {
    return
  }

  const hostname = parseResolvedUrl(readLink('/'))?.hostname ?? ''
  const readFeedLink = (href: ResolvedUrl | undefined) => {
    const linkUrl = parseResolvedUrl(href)

    if (!linkUrl || !isHostOf(linkUrl, hostname)) {
      return
    }

    const feed = tischtennislive.pages.readUrl(linkUrl.href)

    if (feed?.key === 'association') {
      return
    }

    return feed
  }
  const link = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      readFeedLink(readLinkAttribute(element, 'href', readLink)) !== undefined
    )
  })
  const feed = readFeedLink(readLinkAttribute(link, 'href', readLink))

  if (feed?.key === 'group') {
    return { kind: 'group', group: feed.values.group }
  }

  if (feed?.key === 'league') {
    return { kind: 'league', league: feed.values.league }
  }

  return { kind: 'association' }
}

export const tischtennisliveHandler: PlatformHandler = {
  match: (url) => {
    return tischtennislive.pages.readUrl(url) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getTischtennislivePage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // The association's news, dates, documents and tournaments need no value from the page, so
    // every page builds them after its own feeds.
    if (page.kind === 'group') {
      return [
        pageFeeds.getFeedEntry('group-results', { values: { group: page.group } }),
        pageFeeds.getFeedEntry('group-fixtures', { values: { group: page.group } }),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('dates'),
        pageFeeds.getFeedEntry('documents'),
        pageFeeds.getFeedEntry('tournaments'),
      ]
    }

    if (page.kind === 'league') {
      return [
        pageFeeds.getFeedEntry('league-results', { values: { league: page.league } }),
        pageFeeds.getFeedEntry('league-fixtures', { values: { league: page.league } }),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('dates'),
        pageFeeds.getFeedEntry('documents'),
        pageFeeds.getFeedEntry('tournaments'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('news'),
      pageFeeds.getFeedEntry('dates'),
      pageFeeds.getFeedEntry('documents'),
      pageFeeds.getFeedEntry('tournaments'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
