import { decodePathSegment, isString } from 'trousse'
import { velog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: posts, trending.

export type VelogUrl = { kind: 'user'; username: string } | { kind: 'home' }

export const hosts = velog.hosts.exact

const feeds = withHintLabels(velog.feeds)

export const parseVelogUrl = (url: string): VelogUrl | undefined => {
  const page = velog.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key !== 'user') {
    return { kind: 'home' }
  }

  const rawUsername = page.rawValues?.username

  // A malformed escape, such as `%E0%A4%A`, names no user.
  if (!isString(rawUsername) || !decodePathSegment(rawUsername)) {
    return
  }

  return { kind: 'user', username: page.values.username }
}

export const velogHandler: PlatformHandler = {
  match: (url) => {
    return parseVelogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseVelogUrl(url)

    if (!parsed) {
      return []
    }

    // The trending feed needs no value from the page, so every page builds it after its own feeds.
    if (parsed.kind === 'user') {
      return [
        feeds.getFeedEntry('posts', {
          values: { username: parsed.username },
          rawValues: velog.pages.readUrl(url)?.rawValues,
        }),
        feeds.getFeedEntry('trending'),
      ]
    }

    return [feeds.getFeedEntry('trending')]
  },

  getFeedHint: feeds.getFeedHint,
}
