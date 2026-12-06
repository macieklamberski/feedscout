import { note } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog, featured.
// Handler needed for: hashtag, magazine.

export const hosts = note.hosts.exact

const feeds = withHintLabels(note.feeds)

export const noteHandler: PlatformHandler = {
  match: (url) => {
    return note.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = note.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page

    // The featured notes feed needs no value from the page, so every page builds it after its own
    // feeds.
    if (page.key === 'hashtag') {
      return [
        feeds.getFeedEntry('hashtag', { values: page.values, rawValues }),
        feeds.getFeedEntry('featured'),
      ]
    }

    if (page.key === 'magazine') {
      return [
        feeds.getFeedEntry('magazine', { values: page.values, rawValues }),
        feeds.getFeedEntry('featured'),
      ]
    }

    // A note page leads to its author's blog feed.
    if (page.key === 'note' || page.key === 'user') {
      return [
        feeds.getFeedEntry('blog', { values: { username: page.values.username }, rawValues }),
        feeds.getFeedEntry('featured'),
      ]
    }

    return [feeds.getFeedEntry('featured')]
  },

  getFeedHint: feeds.getFeedHint,
}
