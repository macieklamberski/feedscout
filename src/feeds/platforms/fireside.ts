import { fireside } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type FiresideUrl = { kind: 'podcast'; slug: string; tag?: string }

const feeds = withHintLabels(fireside.feeds)

export const parseFiresideUrl = (url: string): FiresideUrl | undefined => {
  const page = fireside.pages.readUrl(url)

  if (!page) {
    return
  }

  // A tag page, /tags/{tag}, has a feed of the episodes with that tag.
  if (page.values.tag) {
    return { kind: 'podcast', slug: page.values.slug, tag: page.values.tag }
  }

  return { kind: 'podcast', slug: page.values.slug }
}

export const firesideHandler: PlatformHandler = {
  match: (url) => {
    return parseFiresideUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseFiresideUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = fireside.pages.readUrl(url)?.rawValues

    if (parsed.tag) {
      return [
        page.getFeedEntry('tag', {
          values: { tag: parsed.tag },
          rawValues,
        }),
        page.getFeedEntry('podcast', { values: { slug: parsed.slug }, rawValues, format: 'rss' }),
        page.getFeedEntry('podcast', { values: { slug: parsed.slug }, rawValues, format: 'json' }),
        page.getFeedEntry('blog'),
      ]
    }

    return [
      page.getFeedEntry('podcast', { values: { slug: parsed.slug }, rawValues, format: 'rss' }),
      page.getFeedEntry('podcast', { values: { slug: parsed.slug }, rawValues, format: 'json' }),
      page.getFeedEntry('blog'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
