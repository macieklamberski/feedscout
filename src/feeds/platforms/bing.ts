import { bing } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: search.
// Handler needed for: news.

export type BingUrl = { kind: 'search'; query: string } | { kind: 'news'; query: string }

const feeds = withHintLabels(bing.feeds)

export const parseBingUrl = (url: string): BingUrl | undefined => {
  const page = bing.pages.readUrl(url)

  // Bing answers any query, an empty one too, with a feed. Without a query it holds no results.
  if (!page?.values.query) {
    return
  }

  return { kind: page.key, query: page.values.query }
}

export const bingHandler: PlatformHandler = {
  match: (url) => {
    return parseBingUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBingUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsed || !pageFeeds) {
      return []
    }

    const rawValues = bing.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'news') {
      return [pageFeeds.getFeedEntry('news', { values: { query: parsed.query }, rawValues })]
    }

    return [pageFeeds.getFeedEntry('search', { values: { query: parsed.query }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
