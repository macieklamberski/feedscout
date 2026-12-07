import { microblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, posts.
// Handler needed for: archive, photos, podcast.

export const domains = microblog.hosts.tenant

const feeds = withHintLabels(microblog.feeds)

export const microblogHandler: PlatformHandler = {
  match: (url) => {
    return microblog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = microblog.pages.readUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // The posts, podcast, archive and photos feeds need no value from the page, so every page
    // builds them after its own feeds.
    if (parsed.key === 'category') {
      const values = { category: parsed.values.category }
      const { rawValues } = parsed

      return [
        page.getFeedEntry('category', { values, rawValues, format: 'rss' }),
        page.getFeedEntry('category', { values, rawValues, format: 'json' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('archive'),
        page.getFeedEntry('photos'),
      ]
    }

    if (parsed.key === 'archive') {
      return [
        page.getFeedEntry('archive'),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('photos'),
      ]
    }

    if (parsed.key === 'photos') {
      return [
        page.getFeedEntry('photos'),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('archive'),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'json' }),
      page.getFeedEntry('podcast', { format: 'rss' }),
      page.getFeedEntry('podcast', { format: 'json' }),
      page.getFeedEntry('archive'),
      page.getFeedEntry('photos'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
