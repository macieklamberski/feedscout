import { captivate } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: podcast.
// Handler needed for: latest.

export type CaptivateUrl = { kind: 'show'; slug: string }

const feeds = withHintLabels(captivate.feeds)

export const parseCaptivateUrl = (url: string): CaptivateUrl | undefined => {
  const page = captivate.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'show', slug: page.values.slug }
}

export const captivateHandler: PlatformHandler = {
  match: (url) => {
    return parseCaptivateUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseCaptivateUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = captivate.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('podcast', { values: { slug: parsed.slug }, rawValues }),
      feeds.getFeedEntry('latest', { values: { slug: parsed.slug }, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
