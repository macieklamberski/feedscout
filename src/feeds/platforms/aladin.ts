import { aladin } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: category.

const feeds = withHintLabels(aladin.feeds)

export const aladinHandler: PlatformHandler = {
  match: (url) => {
    return aladin.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = aladin.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'category') {
      // Only the blog's subscribe page links a category feed, as an http url that redirects here.
      return [
        feeds.getFeedEntry('category', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues }),
      ]
    }

    return [feeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
