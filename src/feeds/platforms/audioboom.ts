import { audioboom } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type AudioboomUrl =
  | { kind: 'channel'; channelId: string }
  | { kind: 'playlist'; playlistId: string }

const feeds = withHintLabels(audioboom.feeds)

export const parseAudioboomUrl = (url: string): AudioboomUrl | undefined => {
  const page = audioboom.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'playlist') {
    return { kind: 'playlist', playlistId: page.values.playlistId }
  }

  return { kind: 'channel', channelId: page.values.channelId }
}

export const audioboomHandler: PlatformHandler = {
  match: (url) => {
    return parseAudioboomUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseAudioboomUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = audioboom.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'playlist') {
      return [
        feeds.getFeedEntry('playlist', { values: { playlistId: parsed.playlistId }, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('podcast', { values: { channelId: parsed.channelId }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
