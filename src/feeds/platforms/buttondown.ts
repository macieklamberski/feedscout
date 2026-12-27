import { buttondown } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(buttondown.feeds)

export const buttondownHandler: PlatformHandler = {
  match: (url) => {
    return buttondown.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = buttondown.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('newsletter', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
