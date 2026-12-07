import { arena } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, profile.
// Handler needed for: editorial.

const feeds = withHintLabels(arena.feeds)

export const arenaHandler: PlatformHandler = {
  match: (url) => {
    return arena.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = arena.pages.readUrl(url)

    if (!page) {
      return []
    }

    // Article pages under /editorial have no feed of their own, and the editorial feed needs no
    // value from the page, so every page builds it after its own feeds.
    if (page.key === 'editorial') {
      return [feeds.getFeedEntry('editorial')]
    }

    const { values, rawValues } = page

    if (page.key === 'channel') {
      return [feeds.getFeedEntry('channel', { values, rawValues }), feeds.getFeedEntry('editorial')]
    }

    return [feeds.getFeedEntry('profile', { values, rawValues }), feeds.getFeedEntry('editorial')]
  },

  getFeedHint: feeds.getFeedHint,
}
