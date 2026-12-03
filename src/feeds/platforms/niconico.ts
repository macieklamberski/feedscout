import { getPathSegments, isAnyOf, isHostOf } from 'trousse'
import { niconico } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { wordOrHyphenRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog, live, videos.

export type NiconicoUrl =
  | { kind: 'channel'; channel: string }
  | { kind: 'live'; channel: string }
  | { kind: 'blomaga'; channel: string }

export const hosts = niconico.hosts.exact

const feeds = withHintLabels(niconico.feeds)

export const parseNiconicoUrl = (url: string): NiconicoUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [channel, section] = getPathSegments(url)

  if (!channel || !wordOrHyphenRegex.test(channel)) {
    return
  }

  if (isAnyOf(section, 'live')) {
    return { kind: 'live', channel }
  }

  if (isAnyOf(section, 'blomaga')) {
    return { kind: 'blomaga', channel }
  }

  return { kind: 'channel', channel }
}

export const niconicoHandler: PlatformHandler = {
  match: (url) => {
    return parseNiconicoUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseNiconicoUrl(url)

    if (!parsed) {
      return []
    }

    const params = { channel: parsed.channel }

    if (parsed.kind === 'live') {
      return [
        feeds.getFeedEntry('live', { values: params }),
        feeds.getFeedEntry('videos', { values: params }),
        feeds.getFeedEntry('blog', { values: params }),
      ]
    }

    if (parsed.kind === 'blomaga') {
      return [
        feeds.getFeedEntry('blog', { values: params }),
        feeds.getFeedEntry('videos', { values: params }),
        feeds.getFeedEntry('live', { values: params }),
      ]
    }

    return [
      feeds.getFeedEntry('videos', { values: params }),
      feeds.getFeedEntry('live', { values: params }),
      feeds.getFeedEntry('blog', { values: params }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
