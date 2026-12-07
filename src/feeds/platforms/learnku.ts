import { learnku } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: site.
// Handler needed for: community.

const feeds = withHintLabels(learnku.feeds)

export const learnkuHandler: PlatformHandler = {
  match: (url) => {
    return learnku.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = learnku.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'community') {
      return [
        feeds.getFeedEntry('community', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('site'),
      ]
    }

    return [feeds.getFeedEntry('site')]
  },

  getFeedHint: feeds.getFeedHint,
}
