import { dasauge } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: jobs, workspaces.

const feeds = withHintLabels(dasauge.feeds)

export const dasaugeHandler: PlatformHandler = {
  match: (url) => {
    return dasauge.isOwnHost(url)
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!dasauge.isOwnHost(url) || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('jobs', { format: 'atom' }),
      pageFeeds.getFeedEntry('workspaces', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
