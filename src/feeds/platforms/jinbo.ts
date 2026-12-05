import { jinbo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, posts, responses, tag.
// Handler needed for: comments, lines, trackbacks.

export type JinboUrl =
  | { kind: 'blog'; username: string }
  | { kind: 'category'; username: string; categoryId: string }
  | { kind: 'tag'; username: string; tag: string }
  | { kind: 'post'; username: string; postId: string }

// A category named by text answers an empty feed under another category's title.
const feedLinkRegex = /^https:\/\/blog\.jinbo\.net\/([^/]+)\/rss$/i

const feeds = withHintLabels(jinbo.feeds)

export const parseJinboUrl = (url: string): JinboUrl | undefined => {
  const page = jinbo.pages.readUrl(url)

  if (!page) {
    return
  }

  const { username } = page.values

  if (page.key === 'category') {
    return { kind: 'category', username, categoryId: page.values.categoryId }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', username, tag: page.values.tag }
  }

  if (page.key === 'post') {
    return { kind: 'post', username, postId: page.values.postId }
  }

  return { kind: 'blog', username }
}

// The site answers a blog under any case of its name, and its pages link the feed in the
// blog's own case.
const getFeedUsername = (content: string | undefined): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      element.attribs.rel === 'alternate' &&
      feedLinkRegex.test(element.attribs.href ?? '')
    )
  })

  return link?.attribs.href?.match(feedLinkRegex)?.[1]
}

const getJinboPage = (url: string, content: string | undefined): JinboUrl | undefined => {
  const parsed = parseJinboUrl(url)

  if (!parsed) {
    return
  }

  const username = getFeedUsername(content) ?? parsed.username

  return { ...parsed, username }
}

export const jinboHandler: PlatformHandler = {
  match: (url) => {
    return parseJinboUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getJinboPage(url, content)

    if (!page) {
      return []
    }

    const { username } = page
    const rawValues = jinbo.pages.readUrl(url)?.rawValues

    if (page.kind === 'category') {
      return [
        feeds.getFeedEntry('category', {
          values: { username, categoryId: page.categoryId },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('category', {
          values: { username, categoryId: page.categoryId },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'atom' }),
      ]
    }

    if (page.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', {
          values: { username, tag: page.tag },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'atom' }),
      ]
    }

    if (page.kind === 'post') {
      return [
        feeds.getFeedEntry('post-responses', {
          values: { username, postId: page.postId },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('post-responses', {
          values: { username, postId: page.postId },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values: { username }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('responses', { values: { username }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('comments', { values: { username }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('trackbacks', { values: { username }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('lines', { values: { username }, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
