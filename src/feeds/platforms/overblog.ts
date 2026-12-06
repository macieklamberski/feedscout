import { overblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(overblog.feeds)

export const overblogHandler: PlatformHandler = {
  match: (url) => {
    return overblog.pages.readUrl(url)?.key === 'blog'
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (overblog.pages.readUrl(url)?.key !== 'blog' || !page) {
      return []
    }

    return [page.getFeedEntry('posts')]
  },

  getFeedHint: feeds.getFeedHint,
}
