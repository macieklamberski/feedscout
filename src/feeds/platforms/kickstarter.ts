import { kickstarter } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: updates.
// Handler needed for: projects.

const feeds = withHintLabels(kickstarter.feeds)

export const kickstarterHandler: PlatformHandler = {
  match: (url) => {
    return kickstarter.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = kickstarter.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The new projects feed needs no value from the page, so every page builds it after its own
    // feeds.
    if (page.key === 'project') {
      return [
        feeds.getFeedEntry('updates', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('projects'),
      ]
    }

    if (page.key === 'page') {
      return [
        feeds.getFeedEntry('page', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('projects'),
      ]
    }

    // Homepage or discover pages - return global new projects feed.
    return [feeds.getFeedEntry('projects')]
  },

  getFeedHint: feeds.getFeedHint,
}
