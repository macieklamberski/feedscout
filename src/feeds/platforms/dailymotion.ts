import { dailymotion } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: channel, playlist, search, trending, videos.

export type DailymotionUrl =
  | { kind: 'user'; username: string }
  | { kind: 'playlist'; playlistId: string }
  | { kind: 'channel'; channel: string }
  | { kind: 'search'; query: string }
  | { kind: 'trending' }

const feeds = withHintLabels(dailymotion.feeds)

export const parseDailymotionUrl = (url: string): DailymotionUrl | undefined => {
  const page = dailymotion.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'trending') {
    return { kind: 'trending' }
  }

  // A share url appends a `_title-slug` to the id, and the feed answers with it as well.
  if (page.key === 'playlist') {
    return { kind: 'playlist', playlistId: page.values.id }
  }

  if (page.key === 'search') {
    return { kind: 'search', query: page.values.query }
  }

  // A channel outside [\w-], such as news.tv, has no /rss/channel/ feed: it answers 404.
  if (page.key === 'channel') {
    return { kind: 'channel', channel: page.values.channel }
  }

  return { kind: 'user', username: page.values.username }
}

export const dailymotionHandler: PlatformHandler = {
  match: (url) => {
    return parseDailymotionUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseDailymotionUrl(url)

    if (!parsed) {
      return []
    }

    // The trending feed needs no value from the page, so every page builds it after its own feeds.
    if (parsed.kind === 'trending') {
      return [feeds.getFeedEntry('trending')]
    }

    const rawValues = dailymotion.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'playlist') {
      return [
        feeds.getFeedEntry('playlist', { values: { id: parsed.playlistId }, rawValues }),
        feeds.getFeedEntry('trending'),
      ]
    }

    if (parsed.kind === 'search') {
      return [
        feeds.getFeedEntry('search', {
          values: { query: parsed.query },
          rawValues,
        }),
        feeds.getFeedEntry('trending'),
      ]
    }

    if (parsed.kind === 'channel') {
      return [
        feeds.getFeedEntry('channel', { values: { channel: parsed.channel }, rawValues }),
        feeds.getFeedEntry('trending'),
      ]
    }

    return [
      feeds.getFeedEntry('videos', { values: { username: parsed.username }, rawValues }),
      feeds.getFeedEntry('trending'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
