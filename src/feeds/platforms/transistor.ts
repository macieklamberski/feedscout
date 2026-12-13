import { transistor } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type TransistorPage = { kind: 'show'; slug: string }

const feeds = withHintLabels(transistor.feeds)

const readFeedSlug = (href: string | undefined): string | undefined => {
  const feed = transistor.feeds.readUrl(href ?? '')

  if (feed?.key !== 'podcast') {
    return
  }

  return feed.values.slug
}

export const getTransistorPage = (
  url: string,
  content: string | undefined,
): TransistorPage | undefined => {
  const page = transistor.pages.readUrl(url)

  if (!page) {
    return
  }

  // The show page links its feed, and the feed slug is not always the subdomain.
  const feedLink = findElement(content, (element) => {
    return readFeedSlug(element.attribs.href) !== undefined
  })

  return { kind: 'show', slug: readFeedSlug(feedLink?.attribs.href) ?? page.values.slug }
}

export const transistorHandler: PlatformHandler = {
  match: (url) => {
    return transistor.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getTransistorPage(url, content)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { slug: page.slug } })]
  },

  getFeedHint: feeds.getFeedHint,
}
