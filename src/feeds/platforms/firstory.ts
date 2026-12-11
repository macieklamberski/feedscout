import { firstory } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(firstory.feeds)

export type FirstoryPage = { kind: 'show'; cuid: string }

export const getFirstoryPage = (
  url: string,
  content: string | undefined,
): FirstoryPage | undefined => {
  if (!firstory.pages.readUrl(url)) {
    return
  }

  // The feed is keyed by the show's cuid, and the vanity-slug form of it answers 403.
  // Show, episode and firstory.cc pages each link the show's feed by an anchor.
  const feedLink = findElement(content, (element) => {
    return element.name === 'a' && firstory.feeds.readUrl(element.attribs.href ?? '') !== undefined
  })
  const cuid = firstory.feeds.readUrl(feedLink?.attribs.href ?? '')?.values.cuid

  if (!cuid) {
    return
  }

  return { kind: 'show', cuid }
}

export const firstoryHandler: PlatformHandler = {
  match: (url, { content } = {}) => {
    return getFirstoryPage(url, content) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getFirstoryPage(url, content)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { cuid: page.cuid } })]
  },

  getFeedHint: feeds.getFeedHint,
}
