import { viabloga } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: category, comments, wiki.

export type ViablogaUrl = { kind: 'blog' } | { kind: 'category'; category: string }

const feeds = withHintLabels(viabloga.feeds)

export const parseViablogaUrl = (url: string): ViablogaUrl | undefined => {
  const page = viabloga.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'category') {
    return { kind: 'category', category: page.values.category }
  }

  return { kind: 'blog' }
}

export const viablogaHandler: PlatformHandler = {
  match: (url) => {
    return parseViablogaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseViablogaUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'category') {
      return [
        page.getFeedEntry('category', {
          values: { category: parsed.category },
          rawValues: viabloga.pages.readUrl(url)?.rawValues,
          format: 'rss',
        }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rdf' }),
        page.getFeedEntry('comments', { format: 'rss' }),
        page.getFeedEntry('wiki', { format: 'rdf' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'rdf' }),
      page.getFeedEntry('comments', { format: 'rss' }),
      page.getFeedEntry('wiki', { format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
