import { getAnyOf } from 'trousse'
import { itchio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: devlog.
// Handler needed for: creator, devlogs, featured, games, genre, made-with, new, platform, sales, section, tag.

export type ItchioUrl =
  | { kind: 'game'; creator: string; game: string }
  | { kind: 'creator'; creator: string; sort?: string }
  | { kind: 'tag'; tag: string; sort?: string }
  | { kind: 'platform'; platform: string }
  | { kind: 'genre'; genre: string }
  | { kind: 'madeWith'; engine: string }
  | { kind: 'games'; sort?: string }
  | { kind: 'listing'; filters: Array<string> }
  | { kind: 'devlogs' }
  | { kind: 'section'; section: string }
  | { kind: 'home' }

type SortValues = { sort?: string }

// The table reads a sort or a section in any case, and the feed is built in the list's spelling.
const sections = [
  'tools',
  'game-assets',
  'soundtracks',
  'physical-games',
  'books',
  'comics',
  'misc',
]
const sorts = [
  'newest',
  'top-rated',
  'top-sellers',
  'on-sale',
  'free',
  'released',
  'in-development',
]

const feeds = withHintLabels(itchio.feeds)

const getSort = (values: SortValues): string | undefined => {
  return getAnyOf(values.sort, sorts)
}

export const parseItchioUrl = (url: string): ItchioUrl | undefined => {
  const page = itchio.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'game') {
    return { kind: 'game', creator: page.values.creator, game: page.values.game }
  }

  if (page.key === 'creator') {
    return { kind: 'creator', creator: page.values.creator, sort: getSort(page.values) }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag, sort: getSort(page.values) }
  }

  if (page.key === 'platform') {
    return { kind: 'platform', platform: page.values.platform }
  }

  if (page.key === 'genre') {
    return { kind: 'genre', genre: page.values.genre }
  }

  if (page.key === 'madeWith') {
    return { kind: 'madeWith', engine: page.values.engine }
  }

  // A listing with two or more filters, such as /games/newest/tag-horror, has its feed at its path.
  if (page.key === 'listing') {
    return { kind: 'listing', filters: page.values.filters ?? [] }
  }

  if (page.key === 'games') {
    return { kind: 'games', sort: getSort(page.values) }
  }

  if (page.key === 'devlogs') {
    return { kind: 'devlogs' }
  }

  if (page.key === 'section') {
    // The table checks the section against the same list, so the list always holds it.
    return {
      kind: 'section',
      section: getAnyOf(page.values.section, sections) ?? page.values.section,
    }
  }

  return { kind: 'home' }
}

export const itchioHandler: PlatformHandler = {
  match: (url) => {
    return parseItchioUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseItchioUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = itchio.pages.readUrl(url)?.rawValues

    // The curated feeds and the devlogs need no value from the page, so every page builds them
    // after its own feeds.
    if (parsed.kind === 'game') {
      const pageFeeds = feeds.forSite(url)

      if (!pageFeeds) {
        return []
      }

      return [
        pageFeeds.getFeedEntry('devlog', { values: { game: parsed.game }, rawValues }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'creator') {
      return [
        feeds.getFeedEntry('creator', {
          values: { creator: parsed.creator, sort: parsed.sort },
          rawValues,
        }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values: { tag: parsed.tag, sort: parsed.sort }, rawValues }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'platform') {
      return [
        feeds.getFeedEntry('platform', { values: { platform: parsed.platform }, rawValues }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'genre') {
      return [
        feeds.getFeedEntry('genre', { values: { genre: parsed.genre }, rawValues }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'madeWith') {
      return [
        feeds.getFeedEntry('made-with', { values: { engine: parsed.engine }, rawValues }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'listing') {
      return [
        feeds.getFeedEntry('games', { values: { filters: parsed.filters }, rawValues }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'games' && parsed.sort) {
      return [
        feeds.getFeedEntry('games', { values: { sort: parsed.sort } }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'games') {
      return [
        feeds.getFeedEntry('games'),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    if (parsed.kind === 'devlogs') {
      return [
        feeds.getFeedEntry('devlogs'),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
      ]
    }

    if (parsed.kind === 'section') {
      return [
        feeds.getFeedEntry('section', { values: { section: parsed.section } }),
        feeds.getFeedEntry('featured'),
        feeds.getFeedEntry('new'),
        feeds.getFeedEntry('sales'),
        feeds.getFeedEntry('devlogs'),
      ]
    }

    return [
      feeds.getFeedEntry('featured'),
      feeds.getFeedEntry('new'),
      feeds.getFeedEntry('sales'),
      feeds.getFeedEntry('devlogs'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
