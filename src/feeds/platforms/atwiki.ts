import { atwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(atwiki.feeds)

export const atwikiHandler: PlatformHandler = {
  match: (url) => {
    return atwiki.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = atwiki.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [
      feeds.getFeedEntry('updated-pages', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rdf',
      }),
      feeds.getFeedEntry('updated-pages', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'atom',
      }),
      feeds.getFeedEntry('new-pages', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rdf',
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
