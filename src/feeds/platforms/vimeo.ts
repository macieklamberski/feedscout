import { vimeo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { digitsRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, group, likes.
// Handler needed for: album, videos.

export type VimeoUrl =
  | { kind: 'channel'; channel: string }
  | { kind: 'group'; group: string }
  | { kind: 'album'; albumId: string }
  | { kind: 'likes'; username: string }
  | { kind: 'user'; username: string }

const feeds = withHintLabels(vimeo.feeds)

export const parseVimeoUrl = (url: string): VimeoUrl | undefined => {
  const page = vimeo.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'channel') {
    return { kind: 'channel', channel: page.values.channel }
  }

  if (page.key === 'group') {
    return { kind: 'group', group: page.values.group }
  }

  // Album/showcase: vimeo.com/album/{id} or vimeo.com/showcase/{id}. Only /album/{id}/rss
  // returns RSS; /showcase/{id}/rss returns 404. /album/{id} 301-redirects to
  // /showcase/{id} in the browser, so users will most often paste the showcase URL.
  if (page.key === 'album') {
    if (!digitsRegex.test(page.values.albumId)) {
      return
    }

    return { kind: 'album', albumId: page.values.albumId }
  }

  return { kind: page.key, username: page.values.username }
}

export const vimeoHandler: PlatformHandler = {
  match: (url) => {
    return parseVimeoUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseVimeoUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = vimeo.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'channel') {
      return [feeds.getFeedEntry('channel', { values: { channel: parsed.channel }, rawValues })]
    }

    if (parsed.kind === 'group') {
      return [feeds.getFeedEntry('group', { values: { group: parsed.group }, rawValues })]
    }

    if (parsed.kind === 'album') {
      return [feeds.getFeedEntry('album', { values: { albumId: parsed.albumId }, rawValues })]
    }

    if (parsed.kind === 'likes') {
      return [
        feeds.getFeedEntry('likes', { values: { username: parsed.username }, rawValues }),
        feeds.getFeedEntry('videos', { values: { username: parsed.username }, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('videos', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
