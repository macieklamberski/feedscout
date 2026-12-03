import { pagecord } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type PagecordUrl = { kind: 'blog' } | { kind: 'tag'; tag: string }

const feeds = withHintLabels(pagecord.feeds)

export const parsePagecordUrl = (url: string): PagecordUrl | undefined => {
  const page = pagecord.pages.readUrl(url)

  if (!page) {
    return
  }

  // A page filtered by `?tag=` links the feed under the same filter.
  if (page.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  return { kind: 'blog' }
}

export const pagecordHandler: PlatformHandler = {
  match: (url) => {
    return parsePagecordUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePagecordUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'tag') {
      const rawValues = pagecord.pages.readUrl(url)?.rawValues

      return [
        page.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues }),
        page.getFeedEntry('blog'),
      ]
    }

    return [page.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
