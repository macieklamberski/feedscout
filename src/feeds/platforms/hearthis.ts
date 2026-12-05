import { hearthis } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type HearthisUrl = { kind: 'profile'; username: string }

const feeds = withHintLabels(hearthis.feeds)

export const parseHearthisUrl = (url: string): HearthisUrl | undefined => {
  const page = hearthis.pages.readUrl(url)

  if (page?.key !== 'profile') {
    return
  }

  return { kind: 'profile', username: page.values.username }
}

export const hearthisHandler: PlatformHandler = {
  match: (url) => {
    return parseHearthisUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHearthisUrl(url)

    if (!parsed) {
      return []
    }

    const values = { username: parsed.username }
    const rawValues = hearthis.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('tracks', { values, rawValues }),
      feeds.getFeedEntry('track-list', { values, rawValues }),
      feeds.getFeedEntry('new-tracks'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
