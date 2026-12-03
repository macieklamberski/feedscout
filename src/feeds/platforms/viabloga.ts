import { parseUrl } from 'trousse'
import { viabloga } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: category, comments, wiki.

export type ViablogaUrl = { kind: 'blog' } | { kind: 'category'; category: string }

const domains = viabloga.hosts.tenant

// A category page is `/{category}.shtml`, and its feed `/{category}.xml`.
const categoryRegex = /^\/([^/.]+)\.shtml$/i

const feeds = withHintLabels(viabloga.feeds)

export const parseViablogaUrl = (url: string): ViablogaUrl | undefined => {
  if (!getTenantSubdomain(url, domains)) {
    return
  }

  const category = categoryRegex.exec(parseUrl(url)?.pathname ?? '')?.[1]

  if (category) {
    return { kind: 'category', category }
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
        page.getFeedEntry('category', { values: { category: parsed.category }, format: 'rss' }),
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
