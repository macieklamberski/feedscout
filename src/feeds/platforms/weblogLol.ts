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

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
