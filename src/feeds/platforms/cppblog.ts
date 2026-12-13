import { cppblog } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, favorites, posts.
// Handler needed for: comments.

const feeds = withHintLabels(cppblog.feeds)

// The site answers a blog in any case and under aliases, and its pages link the blog's own feed.
const getFeedUsername = (
  content: string | undefined,
  url: string,
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.id === 'RSSLink'
  })
  const feed = cppblog.feeds.readUrl(
    readLinkAttribute(link, 'href', createReadLink(url, resolveUrlFn)) ?? '',
  )

  if (feed?.key !== 'posts') {
    return
  }

  return feed.values.username
}

export const cppblogHandler: PlatformHandler = {
  match: (url) => {
    return cppblog.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = cppblog.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page
    const params = { username: getFeedUsername(content, url, resolveUrlFn) ?? page.values.username }

    if (page.key === 'category') {
      return [
        feeds.getFeedEntry('category', {
          values: { ...params, categoryId: page.values.categoryId },
          rawValues,
        }),
        feeds.getFeedEntry('posts', { values: params, rawValues }),
        feeds.getFeedEntry('comments', { values: params, rawValues }),
      ]
    }

    if (page.key === 'favorite') {
      return [
        feeds.getFeedEntry('favorites', {
          values: { ...params, favoriteId: page.values.favoriteId },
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
