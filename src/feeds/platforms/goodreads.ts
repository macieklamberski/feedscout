import { goodreads } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, handler emits no feed.

const feeds = withHintLabels(goodreads.feeds)

// A user page is /user/show/{id}-{slug} and their review list /review/list/{id}-{slug}.
/** @deprecated Goodreads retired its feeds, every list_rss url answers 404. Not a default handler. */
export const goodreadsHandler: PlatformHandler = {
  match: (url) => {
    return goodreads.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = goodreads.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { userId } = page.values

    if (page.key === 'user') {
      return [
        feeds.getFeedEntry('updates', { values: { userId } }),
        feeds.getFeedEntry('reviews', { values: { userId } }),
      ]
    }

    if (page.values.shelf) {
      const values = { userId, shelf: page.values.shelf }

      return [
        feeds.getFeedEntry('shelf', { values, rawValues: page.rawValues }),
        feeds.getFeedEntry('reviews', { values: { userId } }),
        feeds.getFeedEntry('updates', { values: { userId } }),
      ]
    }

    return [
      feeds.getFeedEntry('reviews', { values: { userId } }),
      feeds.getFeedEntry('updates', { values: { userId } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
