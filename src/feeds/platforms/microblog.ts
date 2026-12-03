import { microblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, posts.
// Handler needed for: archive, photos, podcast.

export type MicroblogUrl =
  | { kind: 'category'; username: string; category: string }
  | { kind: 'archive'; username: string }
  | { kind: 'photos'; username: string }
  | { kind: 'blog'; username: string }

export const domains = microblog.hosts.tenant

const feeds = withHintLabels(microblog.feeds)

export const parseMicroblogUrl = (url: string): MicroblogUrl | undefined => {
  const page = microblog.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'category') {
    return { kind: 'category', username: page.values.username, category: page.values.category }
  }

  return { kind: page.key, username: page.values.username }
}

export const microblogHandler: PlatformHandler = {
  match: (url) => {
    return parseMicroblogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseMicroblogUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // The posts, podcast, archive and photos feeds need no value from the page, so every page
    // builds them after its own feeds.
    if (parsed.kind === 'category') {
      const values = { category: parsed.category }
      const rawValues = microblog.pages.readUrl(url)?.rawValues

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

    if (parsed.kind === 'archive') {
      return [
        page.getFeedEntry('archive'),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('photos'),
      ]
    }

    if (parsed.kind === 'photos') {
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
