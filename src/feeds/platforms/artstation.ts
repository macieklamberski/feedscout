import { artstation } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: artwork, portfolio.

export type ArtstationUrl = { kind: 'profile'; username: string } | { kind: 'artwork' }

const feeds = withHintLabels(artstation.feeds)

export const parseArtstationUrl = (url: string): ArtstationUrl | undefined => {
  const page = artstation.pages.readUrl(url)

  // A single artwork at /artwork/{id} names its artist only in the page.
  if (!page || page.key === 'project') {
    return
  }

  if (page.key === 'artwork') {
    return { kind: 'artwork' }
  }

  return { kind: 'profile', username: page.values.username }
}

export const artstationHandler: PlatformHandler = {
  match: (url) => {
    return parseArtstationUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseArtstationUrl(url)

    if (!parsed) {
      return []
    }

    // The artwork feed needs no value from the page, so every page builds it after its own feeds.
    if (parsed.kind === 'artwork') {
      return [
        feeds.getFeedEntry('artwork'),
        feeds.getFeedEntry('artwork', { values: { sorting: 'latest' } }),
      ]
    }

    const rawValues = artstation.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('portfolio', { values: { username: parsed.username }, rawValues }),
      feeds.getFeedEntry('artwork'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
