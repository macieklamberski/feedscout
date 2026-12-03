import { royalroad } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type RoyalroadUrl = { kind: 'fiction'; fictionId: string }

const feeds = withHintLabels(royalroad.feeds)

export const parseRoyalroadUrl = (url: string): RoyalroadUrl | undefined => {
  const page = royalroad.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'fiction', fictionId: page.values.fictionId }
}

export const royalroadHandler: PlatformHandler = {
  match: (url) => {
    return parseRoyalroadUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseRoyalroadUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = royalroad.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('fiction', { values: { fictionId: parsed.fictionId }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
