import { dreamwidth } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, posts-tag.
// Handler needed for: userpics.

export type DreamwidthUrl = { kind: 'journal'; username?: string; tag?: string }

const feeds = withHintLabels(dreamwidth.feeds)

// Bare www.dreamwidth.org has no per-user context, so it names a journal only through a /users/
// or /~ selector in the path.
export const parseDreamwidthUrl = (url: string): DreamwidthUrl | undefined => {
  const page = dreamwidth.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'journal', username: page.values.username, tag: page.values.tag }
}

export const dreamwidthHandler: PlatformHandler = {
  match: (url) => {
    return parseDreamwidthUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseDreamwidthUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // A journal named in the path lives on its own host, where a username with `_` is served on a
    // hostname with `-`. A journal page serves from its own host.
    const values = { journal: parsed.username, tag: parsed.tag }
    const rawValues = dreamwidth.pages.readUrl(url)?.rawValues

    if (parsed.tag) {
      return [
        page.getFeedEntry('posts-tag', { values, rawValues, format: 'rss' }),
        page.getFeedEntry('posts-tag', { values, rawValues, format: 'atom' }),
        page.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        page.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        page.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      page.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      page.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
