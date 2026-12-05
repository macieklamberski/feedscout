import { prose } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type ProseUrl =
  | { kind: 'home' }
  | { kind: 'tag'; username: string; tag: string }
  | { kind: 'blog'; username: string }

const feeds = withHintLabels(prose.feeds)

export const parseProseUrl = (url: string): ProseUrl | undefined => {
  const page = prose.pages.readUrl(url)

  if (!page) {
    return
  }

  // Apex prose.sh is the platform-wide discovery firehose, not a per-blog feed.
  if (page.key === 'home') {
    return { kind: 'home' }
  }

  // `www` is a Prose user like any other, so `www.prose.sh` is a blog.
  if (page.key === 'tag') {
    return { kind: 'tag', username: page.values.username, tag: page.values.tag }
  }

  return { kind: 'blog', username: page.values.username }
}

export const proseHandler: PlatformHandler = {
  match: (url) => {
    return parseProseUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseProseUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'home') {
      return [feeds.getFeedEntry('discovery')]
    }

    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    if (parsed.kind === 'tag') {
      const rawValues = prose.pages.readUrl(url)?.rawValues

      return [page.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues })]
    }

    return [page.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
