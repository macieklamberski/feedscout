import { qiita } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: organization, posts, tag.
// Handler needed for: popular, zine.

const feeds = withHintLabels(qiita.feeds)

export const qiitaHandler: PlatformHandler = {
  match: (url) => {
    return qiita.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = qiita.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    // The popular items and Qiita Zine feeds need no value from the page, so every page builds them
    // after its own feeds.
    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values, rawValues }),
        feeds.getFeedEntry('popular'),
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
      ]
    }

    if (page.key === 'organization') {
      return [
        feeds.getFeedEntry('organization', { values, rawValues }),
        feeds.getFeedEntry('popular'),
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
      ]
    }

    if (page.key === 'popularItems') {
      return [
        feeds.getFeedEntry('popular'),
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
      ]
    }

    if (page.key === 'officialColumns') {
      return [
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
        feeds.getFeedEntry('popular'),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values, rawValues }),
      feeds.getFeedEntry('popular'),
      feeds.getFeedEntry('zine', { format: 'rss' }),
      feeds.getFeedEntry('zine', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
