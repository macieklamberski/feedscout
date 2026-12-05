import { prose } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(prose.feeds)

export const proseHandler: PlatformHandler = {
  match: (url) => {
    return prose.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = prose.pages.readUrl(url)

    if (!page) {
      return []
    }

    // Apex prose.sh is the platform-wide discovery firehose, not a per-blog feed.
    if (page.key === 'home') {
      return [feeds.getFeedEntry('discovery')]
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // `www` is a Prose user like any other, so `www.prose.sh` is a blog.
    if (page.key === 'tag') {
      return [pageFeeds.getFeedEntry('tag', { values: page.values, rawValues: page.rawValues })]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
