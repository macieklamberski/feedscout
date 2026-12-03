import { megaphone } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: podcast.

export type MegaphoneUrl = { kind: 'playlist'; showId: string } | { kind: 'episode' }
export type MegaphonePage = { kind: 'playlist' | 'episode'; showId: string }

const feedUrlRegex = /feeds\.megaphone\.fm\/([\w-]+)/i

const feeds = withHintLabels(megaphone.feeds)

export const parseMegaphoneUrl = (url: string): MegaphoneUrl | undefined => {
  const page = megaphone.pages.readUrl(url)

  if (!page) {
    return
  }

  // The playlist embed names its show by the feed id in the p parameter.
  if (page.key === 'playlist') {
    return { kind: 'playlist', showId: page.values.showId }
  }

  // The episode player names its episode in the path or the e parameter.
  return { kind: 'episode' }
}

export const getMegaphonePage = (
  url: string,
  content: string | undefined,
): MegaphonePage | undefined => {
  const parsed = parseMegaphoneUrl(url)

  if (!parsed) {
    return
  }

  if (parsed.kind === 'playlist') {
    return parsed
  }

  // An episode id is not its show's id, so the show comes from the player's RSS link.
  const showId = content?.match(feedUrlRegex)?.[1]

  if (!showId) {
    return
  }

  return { kind: 'episode', showId }
}

export const megaphoneHandler: PlatformHandler = {
  match: (url) => {
    return parseMegaphoneUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getMegaphonePage(url, content)

    if (!page) {
      return []
    }

    const rawValues = megaphone.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('podcast', { values: { showId: page.showId }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
