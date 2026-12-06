import { sverigesRadio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: program.

const feeds = withHintLabels(sverigesRadio.feeds)

export const sverigesRadioHandler: PlatformHandler = {
  match: (url) => {
    return sverigesRadio.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = sverigesRadio.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('program', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
