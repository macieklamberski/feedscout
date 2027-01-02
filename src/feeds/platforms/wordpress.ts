import { anyWordMatchesAnyOf, getAnyOf, isPresent } from 'trousse'
import { wordpress } from 'urlatlas'
import { digitsRegex } from '../../common/constants.js'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import {
  type PlatformFeedOptions,
  type PlatformFeedParams,
  type PlatformFeedTable,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink } from '../../common/utils/links.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'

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

const archiveKeys = ['category', 'tag', 'author', 'date-archive'] as const

const feeds = withHintLabels(wordpress.feeds)

// urlatlas reads any path outside the route words as a post, so a renamed category base or a
// custom taxonomy, as `/topics/tech/`, reads as one too. A path opening with digits, a year or a
// post id, is a post on any site, since a category base or a taxonomy names itself in words.
const isPostPath = (post: PlatformFeedParams[string]): boolean => {
  return Array.isArray(post) && digitsRegex.test(post[0] ?? '')
}

// Any other path is a post only on a page WordPress marks with the `single` body class, which a
// feed URL alone cannot show, so it gets no post comments hint.
const isSinglePostPage = (content: string | undefined): boolean => {
  const body = findElement(content, (element) => element.name === 'body')

  return hasClass(body, 'single')
}

export const getWordpressFeedHint = (
  rawFeeds: typeof wordpress.feeds,
  url: string,
): DiscoverUriHint | undefined => {
  const feed = rawFeeds.readUrl(url)

  if (feed?.key === 'post-comments' && !isPostPath(feed.values.post)) {
    return
  }

  return withHintLabels(rawFeeds).getFeedHint(url)
}

const dropHint = (entry: DiscoverUriEntry): DiscoverUriEntry => {
  return { uri: entry.uri }
}

// WordPress marks its front page with the `home` body class. An install under a sub-path, as
// `/resources/`, has its front page there, and urlatlas reads that path as a post.
const isFrontPage = (content: string | undefined): boolean => {
  const body = findElement(content, (element) => element.name === 'body')

  return hasClass(body, 'home')
}

// The site-wide feeds, which every page gets after its own.
const composeSiteFeeds = (
  pageFeeds: PlatformFeedTable<WordpressFeedKey>,
  options: PlatformFeedOptions,
): Array<DiscoverUriEntry | undefined> => {
  return [
    pageFeeds.getFeedSpellings('posts', { ...options, format: 'rss' }),
    pageFeeds.getFeedSpellings('posts', { ...options, format: 'atom' }),
    pageFeeds.getFeedSpellings('posts', { ...options, format: 'rdf' }),
    pageFeeds.getFeedSpellings('comments', { ...options, format: 'rss' }),
    pageFeeds.getFeedSpellings('comments', { ...options, format: 'atom' }),
  ]
}

export const composeWordpressFeeds = (
  pageFeeds: PlatformFeedTable<WordpressFeedKey>,
  page: WordpressPage,
  content: string | undefined,
): Array<DiscoverUriEntry | undefined> => {
  const { key, values, rawValues } = page
  const archiveKey = getAnyOf(key, archiveKeys)

  const siteFeeds = composeSiteFeeds(pageFeeds, { values })

  if (archiveKey) {
    return [
      pageFeeds.getFeedSpellings(archiveKey, { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedSpellings(archiveKey, { values, rawValues, format: 'atom' }),
      pageFeeds.getFeedSpellings(archiveKey, { values, rawValues, format: 'rdf' }),
      ...siteFeeds,
    ]
  }

  // The path of the front page is the install's root, so its feeds are the site feeds under it.
  if (key === 'post' && isFrontPage(content)) {
    return composeSiteFeeds(pageFeeds, {
      values: { ...values, base: values.post },
      variant: 'site',
    })
  }

  if (key === 'post') {
    const postFeeds = [
      pageFeeds.getFeedSpellings('post-comments', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedSpellings('post-comments', { values, rawValues, format: 'atom' }),
    ]

    const isPost = isPostPath(values.post) || isSinglePostPage(content)

    return [...(isPost ? postFeeds : postFeeds.filter(isPresent).map(dropHint)), ...siteFeeds]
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
  match: (url, context = {}) => {
    const { content } = context

    if (!readWordpressPage(url)) {
      return false
    }

    // An unregistered {name}.home.blog redirects to home.blog, whose every page links its feed.
    const readLink = getReadLink(url, context)
    const platformFeedLink = findElement(content, (element) => {
      const href = readLinkAttribute(element, 'href', readLink)

      return (
        element.name === 'link' &&
        anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate']) &&
        wordpress.pages.readUrl(href ?? '')?.key === 'platform-feed'
      )
    })

    return platformFeedLink === undefined
  },

  resolve: (url, { content } = {}) => {
    const page = readWordpressPage(url)

    if (!page) {
      return []
    }

    return composeWordpressFeeds(feeds, page, content)
  },

  getFeedHint: (url) => {
    return getWordpressFeedHint(wordpress.feeds, url)
  },
}
