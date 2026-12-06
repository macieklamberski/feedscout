import { tildes } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: group, tag.
// Handler needed for: topics.

const feeds = withHintLabels(tildes.feeds)

export const tildesHandler: PlatformHandler = {
  match: (url) => {
    return tildes.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = tildes.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page
    const { tag } = values

    // The site-wide topics feed needs no value from the page, so every page builds it after its own
    // feeds.
    if (page.key === 'group') {
      if (tag) {
        return [
          feeds.getFeedEntry('group-tag', { values, rawValues, format: 'rss' }),
          feeds.getFeedEntry('group-tag', { values, rawValues, format: 'atom' }),
          feeds.getFeedEntry('topics', { format: 'rss' }),
          feeds.getFeedEntry('topics', { format: 'atom' }),
        ]
      }

      return [
        feeds.getFeedEntry('group', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('group', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('topics', { format: 'rss' }),
        feeds.getFeedEntry('topics', { format: 'atom' }),
      ]
    }

    if (tag) {
      return [
        feeds.getFeedEntry('tag', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('tag', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('topics', { format: 'rss' }),
        feeds.getFeedEntry('topics', { format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('topics', { format: 'rss' }),
      feeds.getFeedEntry('topics', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
