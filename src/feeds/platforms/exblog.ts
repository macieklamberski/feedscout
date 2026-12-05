import { exblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(exblog.feeds)

export const exblogHandler: PlatformHandler = {
  match: (url) => {
    return exblog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = exblog.pages.readUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // Category page: /i{N}.
    if (parsed.key === 'category') {
      const { values, rawValues } = parsed

      return [
        page.getFeedEntry('category', { values, rawValues, format: 'rss' }),
        page.getFeedEntry('category', { values, rawValues, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
