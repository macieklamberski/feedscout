import { buzzsprout } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type BuzzsproutUrl = { kind: 'podcast'; podcastId: string }

const feeds = withHintLabels(buzzsprout.feeds)

export const parseBuzzsproutUrl = (url: string): BuzzsproutUrl | undefined => {
  const page = buzzsprout.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'podcast', podcastId: page.values.podcastId }
}

export const buzzsproutHandler: PlatformHandler = {
  match: (url) => {
    return parseBuzzsproutUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBuzzsproutUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = buzzsprout.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('podcast', { values: { podcastId: parsed.podcastId }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
