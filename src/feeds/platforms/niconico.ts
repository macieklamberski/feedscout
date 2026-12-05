import { niconico } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog, live, videos.

export type NiconicoUrl =
  | { kind: 'channel'; channel: string }
  | { kind: 'live'; channel: string }
  | { kind: 'blomaga'; channel: string }

export const hosts = niconico.hosts.exact

const feeds = withHintLabels(niconico.feeds)

export const parseNiconicoUrl = (url: string): NiconicoUrl | undefined => {
  const page = niconico.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: page.key, channel: page.values.channel }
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
    const rawValues = niconico.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'live') {
      return [
        feeds.getFeedEntry('live', { values: params, rawValues }),
        feeds.getFeedEntry('videos', { values: params, rawValues }),
        feeds.getFeedEntry('blog', { values: params, rawValues }),
      ]
    }

    if (parsed.kind === 'blomaga') {
      return [
        feeds.getFeedEntry('blog', { values: params, rawValues }),
        feeds.getFeedEntry('videos', { values: params, rawValues }),
        feeds.getFeedEntry('live', { values: params, rawValues }),
      ]
    }

    return [
      feeds.getFeedEntry('videos', { values: params, rawValues }),
      feeds.getFeedEntry('live', { values: params, rawValues }),
      feeds.getFeedEntry('blog', { values: params, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
