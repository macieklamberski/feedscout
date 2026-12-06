import { getAnyOf, isAnyOf } from 'trousse'
import { wordpress } from 'urlatlas'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import {
  type PlatformFeedParams,
  type PlatformFeedTable,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: author, category, comments, post-comments, posts, tag.
// Handler adds formats for: author (rdf), category (atom, rdf), comments (atom), post-comments (atom), posts (atom, rdf), tag (atom, rdf).

export type WordpressFeedKey = Parameters<typeof wordpress.feeds.getFeedEntry>[0]

// A page read from a WordPress table, so a WP Engine site reads the same.
export type WordpressPage = {
  key: string
  values: PlatformFeedParams
  rawValues?: PlatformFeedParams
}

const archiveRoutes = ['category', 'tag', 'author']
const archiveKeys = [...archiveRoutes, 'date-archive'] as const

const feeds = withHintLabels(wordpress.feeds)

// urlatlas reads a bare archive route, as `/tag/`, as a post, where WordPress has no page, and so
// reads `/tag/feed/`, the page of the tag named feed, as that post's comments feed.
const isArchiveRoute = (post: PlatformFeedParams[string]): boolean => {
  return Array.isArray(post) && post.length === 1 && isAnyOf(post[0], archiveRoutes)
}

export const getWordpressFeedHint = (
  rawFeeds: typeof wordpress.feeds,
  url: string,
): DiscoverUriHint | undefined => {
  const feed = rawFeeds.readUrl(url)

  if (feed?.key === 'post-comments' && isArchiveRoute(feed.values.post)) {
    return
  }

  return withHintLabels(rawFeeds).getFeedHint(url)
}

export const composeWordpressFeeds = (
  pageFeeds: PlatformFeedTable<WordpressFeedKey>,
  page: WordpressPage,
): Array<DiscoverUriEntry | undefined> => {
  const { key, values, rawValues } = page
  const archiveKey = getAnyOf(key, archiveKeys)

  // The site-wide feeds, which every page gets after its own.
  const siteFeeds = [
    pageFeeds.getFeedSpellings('posts', { values, format: 'rss' }),
    pageFeeds.getFeedSpellings('posts', { values, format: 'atom' }),
    pageFeeds.getFeedSpellings('posts', { values, format: 'rdf' }),
    pageFeeds.getFeedSpellings('comments', { values, format: 'rss' }),
    pageFeeds.getFeedSpellings('comments', { values, format: 'atom' }),
  ]

  if (archiveKey) {
    return [
      pageFeeds.getFeedSpellings(archiveKey, { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedSpellings(archiveKey, { values, rawValues, format: 'atom' }),
      pageFeeds.getFeedSpellings(archiveKey, { values, rawValues, format: 'rdf' }),
      ...siteFeeds,
    ]
  }

  if (key === 'post' && !isArchiveRoute(values.post)) {
    return [
      pageFeeds.getFeedSpellings('post-comments', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedSpellings('post-comments', { values, rawValues, format: 'atom' }),
      ...siteFeeds,
    ]
  }

  return siteFeeds
}

const readWordpressPage = (url: string) => {
  const page = wordpress.pages.readUrl(url)

  if (page?.key === 'platform-feed') {
    return
  }

  return page
}

export const wordpressHandler: PlatformHandler = {
  match: (url, content) => {
    if (!readWordpressPage(url)) {
      return false
    }

    // An unregistered {name}.home.blog redirects to home.blog, whose every page links its feed.
    const platformFeedLink = findElement(content, (element) => {
      return (
        element.name === 'link' &&
        element.attribs.rel === 'alternate' &&
        wordpress.pages.readUrl(element.attribs.href ?? '')?.key === 'platform-feed'
      )
    })

    return platformFeedLink === undefined
  },

  resolve: (url) => {
    const page = readWordpressPage(url)

    if (!page) {
      return []
    }

    return composeWordpressFeeds(feeds, page)
  },

  getFeedHint: (url) => {
    return getWordpressFeedHint(wordpress.feeds, url)
  },
}
