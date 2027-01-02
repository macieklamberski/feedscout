import { anyWordMatchesAnyOf } from 'trousse'
import { jinbo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, posts, responses, tag.
// Handler needed for: comments, lines, trackbacks.

const feeds = withHintLabels(jinbo.feeds)

// The site answers a blog under any case of its name, and its pages link the feed in the
// blog's own case.
const getFeedUsername = (content: string | undefined, readLink: ReadLinkFn): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate']) &&
      jinbo.feeds.readUrl(readLinkAttribute(element, 'href', readLink) ?? '')?.key === 'posts'
    )
  })
  const feed = jinbo.feeds.readUrl(readLinkAttribute(link, 'href', readLink) ?? '')

  if (feed?.key !== 'posts') {
    return
  }

  return feed.values.username
}

export const jinboHandler: PlatformHandler = {
  match: (url) => {
    return jinbo.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = jinbo.pages.readUrl(url)

    if (!page) {
      return []
    }

    const values = {
      ...page.values,
      username: getFeedUsername(content, getReadLink(url, context)) ?? page.values.username,
    }
    const { rawValues } = page

    if (page.key === 'category') {
      return [
        feeds.getFeedEntry('category', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('category', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('responses', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('responses', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('comments', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('comments', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('lines', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('lines', { values, rawValues, format: 'atom' }),
      ]
    }

    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('responses', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('responses', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('comments', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('comments', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('lines', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('lines', { values, rawValues, format: 'atom' }),
      ]
    }

    if (page.key === 'post') {
      return [
        feeds.getFeedEntry('post-responses', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('post-responses', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('responses', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('responses', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('comments', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('comments', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('lines', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('lines', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('responses', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('responses', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('comments', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('comments', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('trackbacks', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('lines', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('lines', { values, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
