import { lobsters } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: domain, stories, tag, top.
// Handler needed for: comments, newest, user-stories.

const feeds = withHintLabels(lobsters.feeds)

export const lobstersHandler: PlatformHandler = {
  match: (url) => {
    return lobsters.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = lobsters.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page

    // The site-wide stories, newest and comments feeds need no value from the page, so every page
    // builds them after its own feeds.
    // A comma joins several tags: /t/{tag1},{tag2}.
    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values: page.values, rawValues }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'domain') {
      return [
        feeds.getFeedEntry('domain', { values: page.values, rawValues }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'user') {
      return [
        feeds.getFeedEntry('user-stories', { values: page.values, rawValues }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    // The top page without a period redirects to the one-week page.
    if (page.key === 'top') {
      const variant = page.values.period ? undefined : 'default-period'

      return [
        feeds.getFeedEntry('top', { values: page.values, rawValues, variant }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'newest') {
      return [
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'comments') {
      return [
        feeds.getFeedEntry('comments'),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
      ]
    }

    return [
      feeds.getFeedEntry('stories'),
      feeds.getFeedEntry('newest'),
      feeds.getFeedEntry('comments'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
