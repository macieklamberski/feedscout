import { megaphone } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: podcast.

export type MegaphonePage = { kind: 'playlist' | 'episode'; showId: string }

const feeds = withHintLabels(megaphone.feeds)

export const getMegaphonePage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): MegaphonePage | undefined => {
  const page = megaphone.pages.readUrl(url)

  if (!page) {
    return
  }

  // The playlist embed names its show by the feed id in the p parameter.
  if (page.key === 'playlist') {
    return { kind: 'playlist', showId: page.values.showId }
  }

  // The episode player names its episode in the path or the e parameter.
  // An episode id is not its show's id, so the show comes from the player's RSS link.
  const feedLink = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      megaphone.feeds.readUrl(readLinkAttribute(element, 'href', readLink) ?? '') !== undefined
    )
  })
  const showId = megaphone.feeds.readUrl(readLinkAttribute(feedLink, 'href', readLink) ?? '')
    ?.values.showId

  if (!showId) {
    return
  }

  return { kind: 'episode', showId }
}

export const megaphoneHandler: PlatformHandler = {
  match: (url) => {
    return megaphone.pages.readUrl(url) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getMegaphonePage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const rawValues = megaphone.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('podcast', { values: { showId: page.showId }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
