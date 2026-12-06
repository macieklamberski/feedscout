import { dblp } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, bot wall.

const feeds = withHintLabels(dblp.feeds)

export const dblpHandler: PlatformHandler = {
  match: (url) => {
    return dblp.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = dblp.pages.readUrl(url)

    if (page?.key === 'venue' || page?.key === 'person') {
      return [feeds.getFeedEntry(page.key, { values: page.values })]
    }

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('updates')]
  },

  getFeedHint: feeds.getFeedHint,
}
