import { coerceArray, isPresent, isString } from 'trousse'
import { youtube } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils/feeds.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: all, live, member-live, member-videos, playlist, popular-live, popular-shorts, popular-videos, shorts, videos.

type YoutubeFeedKey = Parameters<typeof youtube.feeds.getFeedEntry>[0]

export type YoutubeUrl =
  | { kind: 'channel'; channelId?: string; playlistId?: string }
  | { kind: 'watch'; playlistId?: string }
  | { kind: 'short'; playlistId?: string }
  | { kind: 'player'; channelId?: string; username?: string; playlistId?: string }
  | { kind: 'playlist'; playlistId: string }
export type YoutubePage =
  | {
      kind: 'channel' | 'watch' | 'short' | 'player'
      channelId?: string
      username?: string
      playlistId?: string
    }
  | { kind: 'playlist'; playlistId: string }

// A channel page also embeds the IDs of the channels it features, and a bare "channelId" matches
// one of those before the page's own, which sits under "externalId". A video page has no
// "externalId", and its uploader sits under "externalChannelId" and "channelId".
const channelIdRegexes = [
  /"externalId":"(UC[a-zA-Z0-9_-]+)"/,
  /"externalChannelId":"(UC[a-zA-Z0-9_-]+)"/,
  /"channelId":"(UC[a-zA-Z0-9_-]+)"/,
]
const channelPrefixRegex = /^UC/

// The playlists YouTube derives from a channel, each a feed of the channel.
// See: https://stackoverflow.com/a/77816885.
const channelPlaylistKeys: Array<YoutubeFeedKey> = [
  'videos',
  'shorts',
  'live',
  'popular-videos',
  'popular-shorts',
  'popular-live',
  'member-videos',
  'member-shorts',
  'member-live',
]
// The table reads each kind of playlist under its own key, so a list is built under the key whose
// check it passes.
const playlistKeys: Array<YoutubeFeedKey> = ['all', 'playlist', ...channelPlaylistKeys]

const feeds = withHintLabels(youtube.feeds)

const getContentChannelId = (content: string): string | undefined => {
  for (const regex of channelIdRegexes) {
    const match = content.match(regex)

    if (match?.[1]) {
      return match[1]
    }
  }
}

const getPlaylistEntry = (playlistId: string | undefined): DiscoverUriEntry | undefined => {
  return playlistKeys
    .map((key) => feeds.getFeedEntry(key, { values: { playlistId } }))
    .find((entry) => entry !== undefined)
}

// A list derived from the channel is one of the channel's own feeds, and discovery drops an entry
// that repeats a URL, so that feed moves to the front and keeps every spelling it has.
const putPlaylistFirst = (
  playlist: DiscoverUriEntry | undefined,
  channelEntries: Array<DiscoverUriEntry>,
): Array<DiscoverUriEntry> => {
  if (!playlist) {
    return channelEntries
  }

  const playlistUris = coerceArray(playlist.uri)
  const ownEntry = channelEntries.find((entry) => {
    return coerceArray(entry.uri).some((uri) => playlistUris.includes(uri))
  })

  return [ownEntry ?? playlist, ...channelEntries.filter((entry) => entry !== ownEntry)]
}

const getChannelUris = (channelId: string): Array<DiscoverUriEntry> => {
  const channel = channelId.replace(channelPrefixRegex, '')

  return [
    {
      // The bare UU list is the channel's uploads, the second spelling of the channel feed.
      uri: [
        feeds.getFeedUrl('all', { values: { channelId } }),
        feeds.getFeedUrl('all', { values: { channel } }),
      ].filter(isString),
      hint: composeHint('youtube:all'),
    },
    ...channelPlaylistKeys.map((key) => {
      return feeds.getFeedEntry(key, { values: { channel } })
    }),
  ].filter(isPresent)
}

export const parseYoutubeUrl = (url: string): YoutubeUrl | undefined => {
  const page = youtube.pages.readUrl(url)

  if (!page) {
    return
  }

  // The table reads `list` only beside a bare or `playlist` list type, and never a feedless list.
  if (page.key === 'channel') {
    return { kind: 'channel', channelId: page.values.channelId, playlistId: page.values.list }
  }

  if (page.key === 'live-stream') {
    if (!page.values.channelId) {
      return
    }

    return { kind: 'player', channelId: page.values.channelId }
  }

  if (page.key === 'handle') {
    return { kind: 'channel', playlistId: page.values.list }
  }

  if (page.key === 'watch' || page.key === 'short' || page.key === 'player') {
    return { kind: page.key, playlistId: page.values.list }
  }

  if (page.key === 'playlist' && page.values.list) {
    return { kind: 'playlist', playlistId: page.values.list }
  }

  if (page.key === 'user-uploads') {
    return { kind: 'player', username: page.values.user }
  }
}

export const getYoutubePage = (
  url: string,
  content: string | undefined,
): YoutubePage | undefined => {
  const parsed = parseYoutubeUrl(url)

  if (!parsed) {
    return
  }

  if (parsed.kind === 'playlist') {
    return parsed
  }

  if (parsed.kind === 'channel' && parsed.channelId) {
    return parsed
  }

  // An embed names its channel or legacy username in the query, and its page carries neither.
  if (parsed.kind === 'player' && (parsed.channelId || parsed.username)) {
    return parsed
  }

  // Handle, legacy user, custom URL and video pages carry the channel ID only in their content.
  const channelId = content ? getContentChannelId(content) : undefined

  return { ...parsed, channelId }
}

export const youtubeHandler: PlatformHandler = {
  match: (url) => {
    return parseYoutubeUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getYoutubePage(url, content)

    if (!page) {
      return []
    }

    if (page.kind === 'playlist') {
      return [getPlaylistEntry(page.playlistId)].filter(isPresent)
    }

    if (page.channelId) {
      return putPlaylistFirst(getPlaylistEntry(page.playlistId), getChannelUris(page.channelId))
    }

    return [
      feeds.getFeedEntry('all', { values: { user: page.username } }),
      getPlaylistEntry(page.playlistId),
    ].filter(isPresent)
  },

  getFeedHint: feeds.getFeedHint,
}
