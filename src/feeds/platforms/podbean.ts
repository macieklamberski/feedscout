import { podbean } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: podcast.
// Handler needed for: latest.

const feeds = withHintLabels(podbean.feeds)

export const podbeanHandler: PlatformHandler = {
  // The feed host serves every show by path, so it names no show.
  match: (url) => {
    return podbean.pages.readUrl(url)?.key === 'podcast'
  },

  resolve: (url) => {
    const page = podbean.pages.readUrl(url)

    if (page?.key !== 'podcast') {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('podcast', { values, rawValues }),
      feeds.getFeedEntry('latest', { values, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
