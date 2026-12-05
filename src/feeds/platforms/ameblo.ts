import { ameblo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: posts.

export type AmebloUrl = { kind: 'blog'; username: string }

const feeds = withHintLabels(ameblo.feeds)

export const parseAmebloUrl = (url: string): AmebloUrl | undefined => {
  const page = ameblo.pages.readUrl(url)

  if (page?.key !== 'blog') {
    return
  }

  return { kind: 'blog', username: page.values.username }
}

export const amebloHandler: PlatformHandler = {
  match: (url) => {
    return parseAmebloUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseAmebloUrl(url)

    if (!parsed) {
      return []
    }

    const values = { username: parsed.username }
    const rawValues = ameblo.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
