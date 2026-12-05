import { canpan } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler adds formats for: posts (rss).

const feeds = withHintLabels(canpan.feeds)

export const canpanHandler: PlatformHandler = {
  match: (url) => {
    return canpan.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = canpan.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
