import { atypon } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, bot wall.

const feeds = withHintLabels(atypon.feeds)

export const atyponHandler: PlatformHandler = {
  match: (url) => {
    return atypon.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = atypon.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const params = { values: page.values, rawValues: page.rawValues }

    if (page.key === 'wiley-journal') {
      return [
        pageFeeds.getFeedEntry('journal', { ...params, format: 'rss' }),
        pageFeeds.getFeedEntry('ahead-of-print', { ...params, format: 'rdf' }),
        pageFeeds.getFeedEntry('most-cited', { ...params, format: 'rss' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('journal', { ...params, format: 'rdf' }),
      pageFeeds.getFeedEntry('ahead-of-print', { ...params, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
