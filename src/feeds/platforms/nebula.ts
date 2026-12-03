import { getPathSegments, getQueryParam, isAnyOf, isHostOf, parseUrl } from 'trousse'
import { nebula } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, category-plus, videos, videos-plus.
// Handler needed for: channels, originals, videos-all, videos-all-plus.

export type NebulaUrl = { kind: 'channel'; slug: string } | { kind: 'explore'; category?: string }

export const hosts = nebula.hosts.exact

// /explore is the canonical landing page (Nebula 301s root and /videos to it).
// Treated as the global feed surface, not a creator slug.
const globalPaths = ['videos', 'explore']

const feeds = withHintLabels(nebula.feeds)

export const parseNebulaUrl = (url: string): NebulaUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !isHostOf(parsedUrl, hosts)) {
    return
  }

  const [slug] = getPathSegments(parsedUrl)

  // The root, /videos and /explore[/{tab}], optionally filtered by category.
  if (!slug || isAnyOf(slug, globalPaths)) {
    return { kind: 'explore', category: getQueryParam(parsedUrl.searchParams, 'category') }
  }

  return { kind: 'channel', slug }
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

    const { slug } = parsed

    return [
      feeds.getFeedEntry('videos', { values: { slug } }),
      feeds.getFeedEntry('videos-plus', { values: { slug } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
