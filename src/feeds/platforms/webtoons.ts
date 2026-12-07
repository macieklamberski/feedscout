import { webtoons } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: series.

const feeds = withHintLabels(webtoons.feeds)

export const webtoonsHandler: PlatformHandler = {
  match: (url) => {
    return webtoons.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = webtoons.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    // Canvas series serve their feed under /challenge/, and an original's feed answers
    // 500 unless its genre and name match the series.
    if (page.key === 'canvas') {
      return [feeds.getFeedEntry('series', { values, rawValues, variant: 'canvas' })]
    }

    return [feeds.getFeedEntry('series', { values, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
