import { isPresent } from 'trousse'
import { livejournal } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic partly covers blog, community, tag, tildePath, userPath, usersHost.

const feeds = withHintLabels(livejournal.feeds)

export const livejournalHandler: PlatformHandler = {
  match: (url) => {
    return livejournal.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = livejournal.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('posts-tag', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts-tag', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
      ].filter(isPresent)
    }

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
    ].filter(isPresent)
  },

  getFeedHint: feeds.getFeedHint,
}
