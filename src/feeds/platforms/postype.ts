import { postype } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(postype.feeds)

export const postypeHandler: PlatformHandler = {
  match: (url) => {
    return postype.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = postype.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A channel subdomain redirects to www.postype.com/@{channel}.
    if (page.key === 'subdomain') {
      const siteFeeds = feeds.forSite(url)

      if (!siteFeeds) {
        return []
      }

      return [siteFeeds.getFeedEntry('posts')]
    }

    return [
      feeds.getFeedEntry('posts', {
        values: { channel: page.values.channel },
        rawValues: page.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
