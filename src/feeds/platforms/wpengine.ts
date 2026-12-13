import { wpengine } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeWordpressFeeds, getWordpressFeedHint } from './wordpress.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, posts.
// Handler adds formats for: comments (atom), posts (atom, rdf).

const feeds = withHintLabels(wpengine.feeds)

export const wpengineHandler: PlatformHandler = {
  match: (url) => {
    return wpengine.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = wpengine.pages.readUrl(url)

    if (!page) {
      return []
    }

    return composeWordpressFeeds(feeds, page, content)
  },

  getFeedHint: (url) => {
    return getWordpressFeedHint(wpengine.feeds, url)
  },
}
