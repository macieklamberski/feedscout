import { acomics } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: issues.
// Handler needed for: subscriptions.

const feeds = withHintLabels(acomics.feeds)

// A comic lives under /~{comic} and a user under /-{user}, and both keep their case in the feed
// URL, since /~thesweetberries/rss answers 404 where /~TheSweetBerries/rss serves the comic.
export const acomicsHandler: PlatformHandler = {
  match: (url) => {
    return acomics.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = acomics.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'comic') {
      return [feeds.getFeedEntry('issues', { values: page.values, rawValues: page.rawValues })]
    }

    return [feeds.getFeedEntry('subscriptions', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
