import { transistor } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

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
  readLink: ReadLinkFn = getReadLink(url, undefined),
): TransistorPage | undefined => {
  const page = transistor.pages.readUrl(url)

  if (page?.key !== 'show') {
    return
  }

  // The show page links its feed, and the feed slug is not always the subdomain.
  const feedLink = findElement(content, (element) => {
    return readFeedSlug(readLinkAttribute(element, 'href', readLink)) !== undefined
  })

  return {
    kind: 'show',
    slug: readFeedSlug(readLinkAttribute(feedLink, 'href', readLink)) ?? page.values.slug,
  }
}

export const transistorHandler: PlatformHandler = {
  match: (url) => {
    return transistor.pages.readUrl(url)?.key === 'show'
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getTransistorPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { slug: page.slug } })]
  },

  getFeedHint: feeds.getFeedHint,
}
