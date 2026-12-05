import { seesaa } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler adds formats for: posts (rss).

export type SeesaaUrl = { kind: 'blog' }

const feeds = withHintLabels(seesaa.feeds)

export const parseSeesaaUrl = (url: string): SeesaaUrl | undefined => {
  if (seesaa.pages.readUrl(url)?.key !== 'blog') {
    return
  }

  return { kind: 'blog' }
}

export const seesaaHandler: PlatformHandler = {
  match: (url) => {
    return parseSeesaaUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!parseSeesaaUrl(url) || !page) {
      return []
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'rdf' }),
      page.getFeedEntry('podcast', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
