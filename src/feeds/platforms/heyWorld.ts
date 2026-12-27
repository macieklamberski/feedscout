import { heyWorld } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(heyWorld.feeds)

export const heyWorldHandler: PlatformHandler = {
  match: (url) => {
    return heyWorld.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = heyWorld.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
