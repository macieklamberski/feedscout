import { flipboard } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export const hosts = flipboard.hosts.exact

const feeds = withHintLabels(flipboard.feeds)

export const flipboardHandler: PlatformHandler = {
  match: (url) => {
    return flipboard.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = flipboard.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'profile') {
      return [feeds.getFeedEntry('profile', { values: page.values, rawValues: page.rawValues })]
    }

    // Storyboards share the magazine URL shape and its .rss feed.
    if (page.key === 'magazine') {
      return [feeds.getFeedEntry('magazine', { values: page.values, rawValues: page.rawValues })]
    }

    return [feeds.getFeedEntry('topic', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
