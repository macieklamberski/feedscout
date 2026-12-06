import { getAnyOf } from 'trousse'
import { hatenaBookmark } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: bookmarks, hot-category, new-category.
// Handler needed for: hot, new, search, site.

export type HatenaBookmarkUrl =
  | { kind: 'hotentry'; category?: string }
  | { kind: 'entrylist'; category?: string }
  | { kind: 'search'; query: string; params: Record<string, string | undefined> }
  | { kind: 'site'; site: Array<string>; sort?: string }
  | { kind: 'user'; username: string; tag?: string }
  | { kind: 'home' }

// The `all` category is the whole list, which its page links as the bare feed.
const categories = [
  'economics',
  'entertainment',
  'fun',
  'game',
  'general',
  'it',
  'knowledge',
  'life',
  'social',
]

const feeds = withHintLabels(hatenaBookmark.feeds)

export const parseHatenaBookmarkUrl = (url: string): HatenaBookmarkUrl | undefined => {
  const page = hatenaBookmark.pages.readUrl(url)

  if (!page) {
    return
  }

  // An unknown category falls back to the whole list.
  if (page.key === 'hotentry' || page.key === 'entrylist') {
    const category = 'category' in page.values ? page.values.category : undefined

    return { kind: page.key, category: getAnyOf(category, categories) }
  }

  // The old search path answers 301 to /q/{query}, with `target` set for a text or title search.
  // A search without a query lands on the home page.
  if (page.key === 'search') {
    const { target, sort, users, date_range, safe } = page.values
    const query = 'query' in page.values ? page.values.query?.join('/') : page.values.q

    if (!query) {
      return { kind: 'home' }
    }

    return { kind: 'search', query, params: { target, sort, users, date_range, safe } }
  }

  if (page.key === 'site') {
    return { kind: 'site', site: page.values.site ?? [], sort: page.values.sort }
  }

  // A user page filtered by tag links the feed of that tag.
  if (page.key === 'user') {
    return { kind: 'user', username: page.values.username, tag: page.values.tag }
  }

  return { kind: 'home' }
}

export const hatenaBookmarkHandler: PlatformHandler = {
  match: (url) => {
    return parseHatenaBookmarkUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHatenaBookmarkUrl(url)

    if (!parsed) {
      return []
    }

    // The hot and new entry lists need no value from the page, so every page builds them after its
    // own feeds.
    if (parsed.kind === 'hotentry') {
      const { category } = parsed

      if (!category) {
        return [feeds.getFeedEntry('hot'), feeds.getFeedEntry('new')]
      }

      return [
        feeds.getFeedEntry('hot-category', { values: { category } }),
        feeds.getFeedEntry('hot'),
        feeds.getFeedEntry('new'),
      ]
    }

    if (parsed.kind === 'entrylist') {
      const { category } = parsed

      if (!category) {
        return [feeds.getFeedEntry('new'), feeds.getFeedEntry('hot')]
      }

      return [
        feeds.getFeedEntry('new-category', { values: { category } }),
        feeds.getFeedEntry('hot'),
        feeds.getFeedEntry('new'),
      ]
    }

    // Search and per-site listings answer with RSS when `mode=rss` is set.
    if (parsed.kind === 'search') {
      return [
        feeds.getFeedEntry('search', {
          values: { ...parsed.params, query: parsed.query },
          rawValues: hatenaBookmark.pages.readUrl(url)?.rawValues,
        }),
        feeds.getFeedEntry('hot'),
        feeds.getFeedEntry('new'),
      ]
    }

    if (parsed.kind === 'site') {
      return [
        feeds.getFeedEntry('site', {
          values: { site: parsed.site, sort: parsed.sort },
          rawValues: hatenaBookmark.pages.readUrl(url)?.rawValues,
        }),
        feeds.getFeedEntry('hot'),
        feeds.getFeedEntry('new'),
      ]
    }

    // User bookmarks: /{username} or /{username}/bookmark, with an optional tag.
    if (parsed.kind === 'user') {
      const { username, tag } = parsed

      if (tag) {
        return [
          feeds.getFeedEntry('user-tag', { values: { username, tag } }),
          feeds.getFeedEntry('hot'),
          feeds.getFeedEntry('new'),
        ]
      }

      return [
        feeds.getFeedEntry('bookmarks', { values: { username } }),
        feeds.getFeedEntry('hot'),
        feeds.getFeedEntry('new'),
      ]
    }

    return [feeds.getFeedEntry('hot'), feeds.getFeedEntry('new')]
  },

  getFeedHint: feeds.getFeedHint,
}
