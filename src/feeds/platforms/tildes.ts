import { tildes } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: group, tag.
// Handler needed for: topics.

export type TildesUrl =
  | { kind: 'group'; group: string; tag?: string }
  | { kind: 'home'; tag?: string }

const feeds = withHintLabels(tildes.feeds)

export const parseTildesUrl = (url: string): TildesUrl | undefined => {
  const page = tildes.pages.readUrl(url)

  if (!page) {
    return
  }

  const { tag } = page.values

  if (page.key === 'group') {
    return { kind: 'group', group: page.values.group, tag }
  }

  return { kind: 'home', tag }
}

export const tildesHandler: PlatformHandler = {
  match: (url) => {
    return parseTildesUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseTildesUrl(url)

    if (!parsed) {
      return []
    }

    const { tag } = parsed

    // The site-wide topics feed needs no value from the page, so every page builds it after its own
    // feeds.
    if (parsed.kind === 'group') {
      const { group } = parsed
      const rawValues = tildes.pages.readUrl(url)?.rawValues

      if (tag) {
        return [
          feeds.getFeedEntry('group-tag', { values: { group, tag }, rawValues, format: 'rss' }),
          feeds.getFeedEntry('group-tag', { values: { group, tag }, rawValues, format: 'atom' }),
          feeds.getFeedEntry('topics', { format: 'rss' }),
          feeds.getFeedEntry('topics', { format: 'atom' }),
        ]
      }

      return [
        feeds.getFeedEntry('group', { values: { group }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('group', { values: { group }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('topics', { format: 'rss' }),
        feeds.getFeedEntry('topics', { format: 'atom' }),
      ]
    }

    if (tag) {
      return [
        feeds.getFeedEntry('tag', { values: { tag }, format: 'rss' }),
        feeds.getFeedEntry('tag', { values: { tag }, format: 'atom' }),
        feeds.getFeedEntry('topics', { format: 'rss' }),
        feeds.getFeedEntry('topics', { format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('topics', { format: 'rss' }),
      feeds.getFeedEntry('topics', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
