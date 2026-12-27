import { writeas } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(writeas.feeds)

export const writeasHandler: PlatformHandler = {
  match: (url) => {
    return writeas.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = writeas.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values, rawValues }),
        feeds.getFeedEntry('blog', { values, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('blog', { values, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
