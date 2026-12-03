import { goodreads } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, handler emits no feed.

export type GoodreadsUrl =
  | { kind: 'user'; userId: string }
  | { kind: 'reviews'; userId: string; shelf?: string }

const feeds = withHintLabels(goodreads.feeds)

// A user page is /user/show/{id}-{slug} and their review list /review/list/{id}-{slug}.
export const parseGoodreadsUrl = (url: string): GoodreadsUrl | undefined => {
  const page = goodreads.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'user') {
    return { kind: 'user', userId: page.values.userId }
  }

  return { kind: 'reviews', userId: page.values.userId, shelf: page.values.shelf }
}

export const goodreadsHandler: PlatformHandler = {
  match: (url) => {
    return parseGoodreadsUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseGoodreadsUrl(url)

    if (!parsed) {
      return []
    }

    const { userId } = parsed
    const rawValues = goodreads.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'user') {
      return [
        feeds.getFeedEntry('updates', { values: { userId } }),
        feeds.getFeedEntry('reviews', { values: { userId } }),
      ]
    }

    if (parsed.shelf) {
      return [
        feeds.getFeedEntry('shelf', { values: { userId, shelf: parsed.shelf }, rawValues }),
        feeds.getFeedEntry('reviews', { values: { userId } }),
        feeds.getFeedEntry('updates', { values: { userId } }),
      ]
    }

    return [
      feeds.getFeedEntry('reviews', { values: { userId } }),
      feeds.getFeedEntry('updates', { values: { userId } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
