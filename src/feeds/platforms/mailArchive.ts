import { mailArchive } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: list.

const feeds = withHintLabels(mailArchive.feeds)

export const mailArchiveHandler: PlatformHandler = {
  match: (url) => {
    return mailArchive.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = mailArchive.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('list', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rss',
      }),
      pageFeeds.getFeedEntry('list', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rdf',
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
