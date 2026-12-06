import { bloggang } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(bloggang.feeds)

// {user}.bloggang.com answers every path with a redirect to the blog on www.
export const bloggangHandler: PlatformHandler = {
  match: (url) => {
    return bloggang.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bloggang.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
