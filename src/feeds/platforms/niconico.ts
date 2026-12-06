import { niconico } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog, live, videos.

export const hosts = niconico.hosts.exact

const feeds = withHintLabels(niconico.feeds)

export const niconicoHandler: PlatformHandler = {
  match: (url) => {
    return niconico.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = niconico.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'live') {
      return [
        feeds.getFeedEntry('live', { values, rawValues }),
        feeds.getFeedEntry('videos', { values, rawValues }),
        feeds.getFeedEntry('blog', { values, rawValues }),
      ]
    }

    if (page.key === 'blomaga') {
      return [
        feeds.getFeedEntry('blog', { values, rawValues }),
        feeds.getFeedEntry('videos', { values, rawValues }),
        feeds.getFeedEntry('live', { values, rawValues }),
      ]
    }

    return [
      feeds.getFeedEntry('videos', { values, rawValues }),
      feeds.getFeedEntry('live', { values, rawValues }),
      feeds.getFeedEntry('blog', { values, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
