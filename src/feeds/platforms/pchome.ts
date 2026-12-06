import { pchome } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, bot wall.

const feeds = withHintLabels(pchome.feeds)

export const pchomeHandler: PlatformHandler = {
  match: (url) => {
    return pchome.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = pchome.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'category') {
      return [
        feeds.getFeedEntry('category', { values, rawValues }),
        feeds.getFeedEntry('posts', { values, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('posts', { values, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
