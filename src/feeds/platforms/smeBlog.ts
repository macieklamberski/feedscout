import { smeBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(smeBlog.feeds)

export const smeBlogHandler: PlatformHandler = {
  match: (url) => {
    return smeBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = smeBlog.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The site feed needs no value from the page, so every page builds it after its own feeds.
    if (page.key === 'blog') {
      return [
        feeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('site'),
      ]
    }

    return [feeds.getFeedEntry('site')]
  },

  getFeedHint: feeds.getFeedHint,
}
