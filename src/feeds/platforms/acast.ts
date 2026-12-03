import { acast } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: podcast.

export type AcastUrl = { kind: 'show'; slug: string }

const feeds = withHintLabels(acast.feeds)

export const parseAcastUrl = (url: string): AcastUrl | undefined => {
  const page = acast.pages.readUrl(url)

  if (page?.key !== 'show') {
    return
  }

  return { kind: 'show', slug: page.values.slug }
}

export const acastHandler: PlatformHandler = {
  match: (url) => {
    return parseAcastUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseAcastUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = acast.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('podcast', { values: { slug: parsed.slug }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
