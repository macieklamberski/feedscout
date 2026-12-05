import { weblogLol } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(weblogLol.feeds)

export const weblogLolHandler: PlatformHandler = {
  match: (url) => {
    return weblogLol.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!weblogLol.pages.readUrl(url) || !page) {
      return []
    }

    // The http spellings redirect to the blog's https home page, not to the feed.
    const params = { scheme: 'https' }

    return [
      page.getFeedEntry('posts', { values: params, format: 'rss' }),
      page.getFeedEntry('posts', { values: params, format: 'atom' }),
      page.getFeedEntry('posts', { values: params, format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
