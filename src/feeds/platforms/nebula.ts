import { nebula } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, category-plus, videos, videos-plus.
// Handler needed for: channels, originals, videos-all, videos-all-plus.

export type NebulaUrl = { kind: 'channel'; slug: string } | { kind: 'explore'; category?: string }

export const hosts = nebula.hosts.exact

const feeds = withHintLabels(nebula.feeds)

export const parseNebulaUrl = (url: string): NebulaUrl | undefined => {
  const page = nebula.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'explore') {
    return { kind: 'explore', category: page.values.category }
  }

  return { kind: 'channel', slug: page.values.slug }
}

export const nebulaHandler: PlatformHandler = {
  match: (url) => {
    return parseNebulaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseNebulaUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'explore') {
      const { category } = parsed

      if (category) {
        return [
          feeds.getFeedEntry('category', { values: { category } }),
          feeds.getFeedEntry('category-plus', { values: { category } }),
          feeds.getFeedEntry('videos-all'),
          feeds.getFeedEntry('videos-all-plus'),
          feeds.getFeedEntry('originals'),
          feeds.getFeedEntry('channels'),
        ]
      }

      return [
        feeds.getFeedEntry('videos-all'),
        feeds.getFeedEntry('videos-all-plus'),
        feeds.getFeedEntry('originals'),
        feeds.getFeedEntry('channels'),
      ]
    }

    const values = { slug: parsed.slug }
    const rawValues = nebula.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('videos', { values, rawValues }),
      feeds.getFeedEntry('videos-plus', { values, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
