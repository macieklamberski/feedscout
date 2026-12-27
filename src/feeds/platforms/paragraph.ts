import { paragraph } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: blog.

const feeds = withHintLabels(paragraph.feeds)

export const paragraphHandler: PlatformHandler = {
  match: (url) => {
    return paragraph.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = paragraph.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
