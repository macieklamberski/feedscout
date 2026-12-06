import { pinterest } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: pins.

export type PinterestUrl =
  | { kind: 'user'; username: string }
  | { kind: 'tab'; username: string }
  | { kind: 'board'; username: string; board: string }

export const hosts = pinterest.hosts.exact

const feeds = withHintLabels(pinterest.feeds)

export const parsePinterestUrl = (url: string): PinterestUrl | undefined => {
  const page = pinterest.pages.readUrl(url)

  if (!page) {
    return
  }

  const { username } = page.values

  // A profile tab, such as /{user}/pins, reads as the user through an alias.
  if (page.key === 'user') {
    return { kind: page.isAliasMatch ? 'tab' : 'user', username }
  }

  return { kind: 'board', username, board: page.values.board }
}

export const pinterestHandler: PlatformHandler = {
  match: (url) => {
    return parsePinterestUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePinterestUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = pinterest.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'board') {
      const params = { username: parsed.username, board: parsed.board }

      return [feeds.getFeedEntry('board', { values: params, rawValues })]
    }

    return [feeds.getFeedEntry('pins', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
