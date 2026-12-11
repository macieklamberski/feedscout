import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { letterboxdHandler } from './letterboxd.js'

describe('letterboxdHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://letterboxd.com/dave'],
      [true, 'https://letterboxd.com/dave/films/'],
      [true, 'https://letterboxd.com/dave/films/diary/'],
      [true, 'https://letterboxd.com/dave/list/official-top-250-narrative-feature-films/'],
      [true, 'https://www.letterboxd.com/dave'],
      [true, 'https://letterboxd.com/journal/'],
      [false, 'https://letterboxd.com'],
      [false, 'https://letterboxd.com/robots.txt'],
      [false, 'https://example.com/letterboxd'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(letterboxdHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return RSS feed for user profile', () => {
      const value = 'https://letterboxd.com/dave'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://letterboxd.com/dave/rss/',
          hint: { key: 'letterboxd:diary', label: 'Diary' },
        },
        {
          uri: 'https://letterboxd.com/journal/rss/',
          hint: { key: 'letterboxd:journal', label: 'Journal' },
        },
      ]

      expect(letterboxdHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the case of a username', async () => {
      const value = 'https://letterboxd.com/Dave'
      const expected: DiscoverUriEntry = {
        uri: 'https://letterboxd.com/Dave/rss/',
        hint: { key: 'letterboxd:diary', label: 'Diary' },
      }
      const [diaryFeed] = await letterboxdHandler.resolve(value, {})

      expect(diaryFeed).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://letterboxd.com/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://letterboxd.com/c+plus/rss/',
        hint: { key: 'letterboxd:diary', label: 'Diary' },
      }
      const [diaryFeed] = await letterboxdHandler.resolve(value, {})

      expect(diaryFeed).toEqual(expected)
    })

    it('should return Journal feed for /journal', () => {
      const value = 'https://letterboxd.com/journal'
      const expected = [
        {
          uri: 'https://letterboxd.com/journal/rss/',
          hint: { key: 'letterboxd:journal', label: 'Journal' },
        },
      ]

      expect(letterboxdHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return Journal feed for /journal with a capitalized journal segment', () => {
      const value = 'https://letterboxd.com/Journal'
      const expected = [
        {
          uri: 'https://letterboxd.com/journal/rss/',
          hint: { key: 'letterboxd:journal', label: 'Journal' },
        },
      ]

      expect(letterboxdHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return Journal feed for a journal article', () => {
      const value = 'https://letterboxd.com/journal/the-best-films-of-the-year'
      const expected = [
        {
          uri: 'https://letterboxd.com/journal/rss/',
          hint: { key: 'letterboxd:journal', label: 'Journal' },
        },
      ]

      expect(letterboxdHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for the homepage', () => {
      const value = 'https://letterboxd.com/'
      const expected: Array<DiscoverUriEntry> = []

      expect(letterboxdHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the diary hint for a member feed on the embed host', () => {
      const value = 'https://embed.letterboxd.com/alice/rss/'
      const expected: DiscoverUriHint = { key: 'letterboxd:diary', label: 'Diary' }

      expect(letterboxdHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return a member feed as itself', async () => {
    const value = 'https://letterboxd.com/alice/rss/'
    const options = {
      ...defaultPlatformOptions,
      handlers: [letterboxdHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [
      { uri: value, hint: { key: 'letterboxd:diary', label: 'Diary' } },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
