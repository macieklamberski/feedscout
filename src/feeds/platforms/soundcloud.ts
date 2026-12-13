import { execOn } from 'trousse'
import { soundcloud } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: tracks.

export type SoundcloudPage =
  | { kind: 'user'; userId: string }
  | { kind: 'playlist'; playlistId: string }

export const hosts = soundcloud.hosts.exact

const userIdRegex = /soundcloud:\/\/users:(\d+)/
const playlistIdRegex = /soundcloud:\/\/playlists:(\d+)/

const feeds = withHintLabels(soundcloud.feeds)

// A profile or playlist path names it by slug, but the feed takes the numeric id the page carries.
export const getSoundcloudPage = (
  url: string,
  content: string | undefined,
): SoundcloudPage | undefined => {
  if (!soundcloud.pages.readUrl(url)) {
    return
  }

  const userId = execOn(userIdRegex, content)?.[1]

  if (userId) {
    return { kind: 'user', userId }
  }

  const playlistId = execOn(playlistIdRegex, content)?.[1]

  if (playlistId) {
    return { kind: 'playlist', playlistId }
  }
}

export const soundcloudHandler: PlatformHandler = {
  match: (url) => {
    return soundcloud.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getSoundcloudPage(url, content)

    if (!page) {
      return []
    }

    if (page.kind === 'playlist') {
      return [feeds.getFeedEntry('playlist', { values: { playlistId: page.playlistId } })]
    }

    return [feeds.getFeedEntry('tracks', { values: { userId: page.userId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
