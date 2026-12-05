import { bearblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: discover.

export type BearblogUrl = { kind: 'discover' } | { kind: 'blog'; blog: string; tag?: string }

const feeds = withHintLabels(bearblog.feeds)

export const parseBearblogUrl = (url: string): BearblogUrl | undefined => {
  const page = bearblog.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'discover') {
    return { kind: 'discover' }
  }

  return { kind: 'blog', blog: page.values.blog, tag: page.values.tag }
}

export const bearblogHandler: PlatformHandler = {
  match: (url) => {
    return parseBearblogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBearblogUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'discover') {
      return [
        page.getFeedEntry('discover', { format: 'atom' }),
        page.getFeedEntry('discover', { format: 'rss' }),
      ]
    }

    if (parsed.tag) {
      const params = { tag: parsed.tag }
      const rawValues = bearblog.pages.readUrl(url)?.rawValues

      return [
        page.getFeedEntry('tag', { values: params, rawValues, format: 'atom' }),
        page.getFeedEntry('tag', { values: params, rawValues, format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
