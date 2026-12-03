import { devto } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: community.
// Handler needed for: latest, posts, tag.

const feeds = withHintLabels(devto.feeds)

// An article lives under its author's name, a user or an organization: /{name}/{slug}.
// An article lives under its author's name, a user or an organization: /{name}/{slug}.
export const devtoHandler: PlatformHandler = {
  match: (url) => {
    return devto.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = devto.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The community and latest feeds need no value from the page, so every page builds them after
    // its own feeds.
    if (page.key === 'home') {
      return [feeds.getFeedEntry('community'), feeds.getFeedEntry('latest')]
    }

    if (page.key === 'latest') {
      return [feeds.getFeedEntry('latest'), feeds.getFeedEntry('community')]
    }

    const { values, rawValues } = page

    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values, rawValues }),
        feeds.getFeedEntry('community'),
        feeds.getFeedEntry('latest'),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values, rawValues }),
      feeds.getFeedEntry('community'),
      feeds.getFeedEntry('latest'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
