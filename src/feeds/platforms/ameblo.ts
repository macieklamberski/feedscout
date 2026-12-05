import { ameblo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: posts.

const feeds = withHintLabels(ameblo.feeds)

export const amebloHandler: PlatformHandler = {
  match: (url) => {
    return ameblo.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = ameblo.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
