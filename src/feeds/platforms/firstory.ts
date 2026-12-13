import { firstory } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(firstory.feeds)

export type FirstoryPage = { kind: 'show'; cuid: string }

export const getFirstoryPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): FirstoryPage | undefined => {
  if (!firstory.pages.readUrl(url)) {
    return
  }

  // The feed is keyed by the show's cuid, and the vanity-slug form of it answers 403.
  // Show, episode and firstory.cc pages each link the show's feed by an anchor.
  const readLink = createReadLink(url, resolveUrlFn)
  const feedLink = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      firstory.feeds.readUrl(readLinkAttribute(element, 'href', readLink) ?? '') !== undefined
    )
  })
  const cuid = firstory.feeds.readUrl(readLinkAttribute(feedLink, 'href', readLink) ?? '')?.values
    .cuid

  if (!cuid) {
    return
  }

  return { kind: 'show', cuid }
}

export const firstoryHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return getFirstoryPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getFirstoryPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { cuid: page.cuid } })]
  },

  getFeedHint: feeds.getFeedHint,
}
