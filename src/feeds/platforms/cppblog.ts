import { decodePercent, getPathSegments, isAnyOf, isHostOf } from 'trousse'
import { cppblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, favorites, posts.
// Handler needed for: comments.

export type CppblogUrl =
  | { kind: 'blog'; username: string }
  | { kind: 'category'; username: string; categoryId: string }
  | { kind: 'favorite'; username: string; favoriteId: string }

const hosts = cppblog.hosts.exact

const listPageRegex = /^(\d+)\.html$/i
const feedLinkRegex = /^https?:\/\/(?:www\.)?cppblog\.com\/([^/]+)\/rss\.aspx$/i

const feeds = withHintLabels(cppblog.feeds)

export const parseCppblogUrl = (url: string): CppblogUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [rawUsername, section, page] = getPathSegments(url)

  if (!rawUsername || rawUsername.includes('.')) {
    return
  }

  const username = decodePercent(rawUsername)

  const listId = page?.match(listPageRegex)?.[1]

  if (listId && isAnyOf(section, 'category')) {
    return { kind: 'category', username, categoryId: listId }
  }

  if (listId && isAnyOf(section, 'favorite')) {
    return { kind: 'favorite', username, favoriteId: listId }
  }

  return { kind: 'blog', username }
}

// The site answers a blog in any case and under aliases, and its pages link the blog's own feed.
const getFeedUsername = (content: string | undefined): string | undefined => {
  const link = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.id === 'RSSLink'
  })

  return link?.attribs.href?.match(feedLinkRegex)?.[1]
}

const getCppblogPage = (url: string, content: string | undefined): CppblogUrl | undefined => {
  const parsed = parseCppblogUrl(url)

  if (!parsed) {
    return
  }

  return { ...parsed, username: getFeedUsername(content) ?? parsed.username }
}

export const cppblogHandler: PlatformHandler = {
  match: (url) => {
    return parseCppblogUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getCppblogPage(url, content)

    if (!page) {
      return []
    }

    // ponytail: https://www.cppblog.com fails TLS, so the feeds stay on plain HTTP whatever scheme
    // the page came in on. Drop this once urlatlas has an http-only row for cppblog.
    const params = { scheme: 'http', username: page.username }
    const rawValues = cppblog.pages.readUrl(url)?.rawValues

    if (page.kind === 'category') {
      return [
        feeds.getFeedEntry('category', {
          values: { ...params, categoryId: page.categoryId },
          rawValues,
        }),
        feeds.getFeedEntry('posts', { values: params, rawValues }),
        feeds.getFeedEntry('comments', { values: params, rawValues }),
      ]
    }

    if (page.kind === 'favorite') {
      return [
        feeds.getFeedEntry('favorites', {
          values: { ...params, favoriteId: page.favoriteId },
          rawValues,
        }),
        feeds.getFeedEntry('posts', { values: params, rawValues }),
        feeds.getFeedEntry('comments', { values: params, rawValues }),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values: params, rawValues }),
      feeds.getFeedEntry('comments', { values: params, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
