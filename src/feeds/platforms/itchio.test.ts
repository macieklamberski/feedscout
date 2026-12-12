import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { itchioHandler } from './itchio.js'

describe('itchioHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://itch.io/games'],
      [false, 'https://notitch.io'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(itchioHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the feed of a listing with two filters', () => {
      const value = 'https://itch.io/games/tag-horror/tag-pixel-art'
      const expected = [
        {
          uri: 'https://itch.io/games/tag-horror/tag-pixel-art.xml',
          hint: { key: 'itchio:games', label: 'Games' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the tag feed of a sorted tag listing', () => {
      const value = 'https://itch.io/games/newest/tag-horror'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://itch.io/games/newest/tag-horror.xml',
          hint: { key: 'itchio:tag', label: 'Tag' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the creator feed of a sorted creator listing', () => {
      const value = 'https://itch.io/games/newest/by-alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://itch.io/games/newest/by-alice.xml',
          hint: { key: 'itchio:creator', label: 'Creator' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a URL outside itch.io', () => {
      expect(itchioHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return devlog feed for game page on subdomain', () => {
      const value = 'https://bob.itch.io/a-tavern-for-tea'
      const expected = [
        {
          uri: 'https://bob.itch.io/a-tavern-for-tea/devlog.rss',
          hint: { key: 'itchio:devlog', label: 'Devlog' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return creator feed for creator root', () => {
      const value = 'https://alice.itch.io/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://itch.io/games/by-alice.xml',
          hint: { key: 'itchio:creator', label: 'Creator' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a tag as the page writes it', async () => {
      const value = 'https://itch.io/games/tag-c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://itch.io/games/tag-c+plus.xml',
        hint: { key: 'itchio:tag', label: 'Tag' },
      }
      const [tagFeed] = await itchioHandler.resolve(value, {})

      expect(tagFeed).toEqual(expected)
    })

    it('should return platform feed for platform path', () => {
      const value = 'https://itch.io/games/platform-web'
      const expected = [
        {
          uri: 'https://itch.io/games/platform-web.xml',
          hint: { key: 'itchio:platform', label: 'Platform' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return genre feed for genre path', () => {
      const value = 'https://itch.io/games/genre-puzzle'
      const expected = [
        {
          uri: 'https://itch.io/games/genre-puzzle.xml',
          hint: { key: 'itchio:genre', label: 'Genre' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return made-with feed for made-with path', () => {
      const value = 'https://itch.io/games/made-with-unity'
      const expected = [
        {
          uri: 'https://itch.io/games/made-with-unity.xml',
          hint: { key: 'itchio:made-with', label: 'Made with' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return sort feed for sort path', () => {
      const value = 'https://itch.io/games/newest'
      const expected = [
        {
          uri: 'https://itch.io/games/newest.xml',
          hint: { key: 'itchio:games', label: 'Games' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return lowercase sort feed for a capitalized top-rated path', () => {
      const value = 'https://itch.io/games/Top-Rated'
      const expected = [
        {
          uri: 'https://itch.io/games/top-rated.xml',
          hint: { key: 'itchio:games', label: 'Games' },
        },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return games feed for /games path', () => {
      const value = 'https://itch.io/games'
      const expected = [
        { uri: 'https://itch.io/games.xml', hint: { key: 'itchio:games', label: 'Games' } },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return devlogs feed for /devlogs path', () => {
      const value = 'https://itch.io/devlogs'
      const expected = [
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return section feed for tools path', () => {
      const value = 'https://itch.io/tools'
      const expected = [
        { uri: 'https://itch.io/tools.xml', hint: { key: 'itchio:section', label: 'Section' } },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return lowercase section feed for a capitalized tools path', () => {
      const value = 'https://itch.io/Tools'
      const expected = [
        { uri: 'https://itch.io/tools.xml', hint: { key: 'itchio:section', label: 'Section' } },
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return curated feeds for root path', () => {
      const value = 'https://itch.io/'
      const expected = [
        {
          uri: 'https://itch.io/feed/featured.xml',
          hint: { key: 'itchio:featured', label: 'Featured' },
        },
        { uri: 'https://itch.io/feed/new.xml', hint: { key: 'itchio:new', label: 'New' } },
        { uri: 'https://itch.io/feed/sales.xml', hint: { key: 'itchio:sales', label: 'Sales' } },
        { uri: 'https://itch.io/devlogs.xml', hint: { key: 'itchio:devlogs', label: 'Devlogs' } },
      ]

      expect(itchioHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the tag hint for a tag feed on www', () => {
      const value = 'https://www.itch.io/games/tag-horror.xml'
      const expected: DiscoverUriHint = { key: 'itchio:tag', label: 'Tag' }

      expect(itchioHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a sorted tag feed on the www host over http as itself', async () => {
      const value = 'http://www.itch.io/games/free/tag-anime.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [itchioHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.itch.io/games/free/tag-anime.xml',
          hint: { key: 'itchio:tag', label: 'Tag' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
