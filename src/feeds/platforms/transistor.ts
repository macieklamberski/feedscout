import { transistor } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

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
  resolveUrlFn?: ResolveUrlFn,
): TransistorPage | undefined => {
  const page = transistor.pages.readUrl(url)

  if (!page) {
    return
  }

  // The show page links its feed, and the feed slug is not always the subdomain.
  const readLink = createReadLink(url, resolveUrlFn)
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
    return transistor.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getTransistorPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { slug: page.slug } })]
  },

  getFeedHint: feeds.getFeedHint,
}
