import { arena } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, profile.
// Handler needed for: editorial.

export type ArenaUrl =
  | { kind: 'profile'; username: string }
  | { kind: 'channel'; username: string; channel: string }
  | { kind: 'editorial' }

const feeds = withHintLabels(arena.feeds)

export const parseArenaUrl = (url: string): ArenaUrl | undefined => {
  const page = arena.pages.readUrl(url)

  // Article pages under /editorial have no feed of their own.
  if (page?.key === 'editorial') {
    return { kind: 'editorial' }
  }

  if (page?.key === 'channel') {
    return { kind: 'channel', username: page.values.username, channel: page.values.channel }
  }

  if (page?.key === 'profile') {
    return { kind: 'profile', username: page.values.username }
  }
}

export const arenaHandler: PlatformHandler = {
  match: (url) => {
    return parseArenaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseArenaUrl(url)

    if (!parsed) {
      return []
    }

    // The editorial feed needs no value from the page, so every page builds it after its own feeds.
    if (parsed.kind === 'editorial') {
      return [feeds.getFeedEntry('editorial')]
    }

    const rawValues = arena.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'channel') {
      const values = { username: parsed.username, channel: parsed.channel }

      return [feeds.getFeedEntry('channel', { values, rawValues }), feeds.getFeedEntry('editorial')]
    }

    return [
      feeds.getFeedEntry('profile', { values: { username: parsed.username }, rawValues }),
      feeds.getFeedEntry('editorial'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
