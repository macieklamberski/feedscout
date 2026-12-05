import { cratesIo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: new-crates, releases, updates.

const feeds = withHintLabels(cratesIo.feeds)

export const cratesIoHandler: PlatformHandler = {
  match: (url) => {
    return cratesIo.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = cratesIo.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The new crates and updates feeds need no value from the page, so every page builds them after
    // its own feeds. The feed path takes the crate name in its canonical case and separator, and
    // any other spelling answers 403, while the page URL accepts both.
    if (page.key === 'crate') {
      return [
        feeds.getFeedEntry('releases', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('new-crates'),
        feeds.getFeedEntry('updates'),
      ]
    }

    return [feeds.getFeedEntry('new-crates'), feeds.getFeedEntry('updates')]
  },

  getFeedHint: feeds.getFeedHint,
}
