import { hautetfort } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(hautetfort.feeds)

export const hautetfortHandler: PlatformHandler = {
  match: (url) => {
    return hautetfort.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = hautetfort.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // Blog subdomains serve no certificate for their own name, so the feeds stay on http.
    const params = { scheme: 'http' }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', {
          values: { ...page.values, ...params },
          rawValues: page.rawValues,
        }),
        pageFeeds.getFeedEntry('posts', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values: params, format: 'rss' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { values: params, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
