import { rubygems } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: versions.
// Handler needed for: latest-gems.

const feeds = withHintLabels(rubygems.feeds)

export const rubygemsHandler: PlatformHandler = {
  match: (url) => {
    return rubygems.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = rubygems.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The latest gems feed needs no value from the page, so every page builds it after its own
    // feeds. Gem names are case-sensitive: /gems/RedCloth/versions.atom answers and /gems/redcloth
    // 404s.
    if (page.key === 'gem') {
      return [
        feeds.getFeedEntry('versions', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('latest-gems'),
      ]
    }

    // Every other page, the home page included, links the latest gems feed, and every page links
    // the FeedBurner mirror of this feed, which now serves the home page HTML.
    return [feeds.getFeedEntry('latest-gems')]
  },

  getFeedHint: feeds.getFeedHint,
}
