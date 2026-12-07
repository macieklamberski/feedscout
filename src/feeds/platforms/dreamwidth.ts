import { isPresent } from 'trousse'
import { dreamwidth } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, posts-tag.
// Handler needed for: userpics.

const feeds = withHintLabels(dreamwidth.feeds)

// Bare www.dreamwidth.org has no per-user context, so it names a journal only through a /users/
// or /~ selector in the path.
export const dreamwidthHandler: PlatformHandler = {
  match: (url) => {
    return dreamwidth.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = dreamwidth.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // A journal named in the path lives on its own host, where a username with `_` is served on a
    // hostname with `-`. A journal page serves from its own host.
    const values = { journal: page.values.username, tag: page.values.tag }
    const rawValues = page.rawValues

    if (page.values.tag) {
      return [
        pageFeeds.getFeedEntry('posts-tag', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('posts-tag', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
      ].filter(isPresent)
    }

    return [
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      pageFeeds.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
    ].filter(isPresent)
  },

  getFeedHint: feeds.getFeedHint,
}
