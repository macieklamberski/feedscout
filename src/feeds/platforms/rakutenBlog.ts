import { rakutenBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(rakutenBlog.feeds)

export const rakutenBlogHandler: PlatformHandler = {
  match: (url) => {
    return rakutenBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = rakutenBlog.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
