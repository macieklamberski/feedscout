import { douban } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: interests, subject-reviews.
// Handler needed for: book-reviews, drama-reviews, movie-reviews, music-reviews, new-movie-reviews, notes, popular-reviews, reviews.

const feeds = withHintLabels(douban.feeds)

export const doubanHandler: PlatformHandler = {
  match: (url) => {
    return douban.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = douban.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The category review feeds need no value from the page, so every page builds them after its
    // own feeds.
    if (page.key === 'user') {
      return [
        feeds.getFeedEntry('interests', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('reviews', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('notes', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('book-reviews'),
        feeds.getFeedEntry('movie-reviews'),
        feeds.getFeedEntry('music-reviews'),
        feeds.getFeedEntry('drama-reviews'),
        feeds.getFeedEntry('new-movie-reviews'),
        feeds.getFeedEntry('popular-reviews'),
      ]
    }

    if (page.key === 'subject') {
      return [
        feeds.getFeedEntry('subject-reviews', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('book-reviews'),
        feeds.getFeedEntry('movie-reviews'),
        feeds.getFeedEntry('music-reviews'),
        feeds.getFeedEntry('drama-reviews'),
        feeds.getFeedEntry('new-movie-reviews'),
        feeds.getFeedEntry('popular-reviews'),
      ]
    }

    return [
      feeds.getFeedEntry('book-reviews'),
      feeds.getFeedEntry('movie-reviews'),
      feeds.getFeedEntry('music-reviews'),
      feeds.getFeedEntry('drama-reviews'),
      feeds.getFeedEntry('new-movie-reviews'),
      feeds.getFeedEntry('popular-reviews'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
