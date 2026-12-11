import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { alloforumHandler } from './alloforum.js'

describe('alloforumHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.alloforum.com/'],
      [true, 'https://example.alloforum.com'],
      [true, 'https://example.alloforum.com/sample-topic-t123-1.html'],
      [true, 'https://example.alloforum.com/profil-alice.html'],
      [true, 'https://example.alloforum.com/stats.php'],
      [false, 'https://alloforum.com/'],
      [false, 'https://www.alloforum.com/'],
      [false, 'https://www.example.alloforum.com/'],
      [false, 'https://example.notalloforum.com/'],
      [false, 'https://example.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(alloforumHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside AlloForum', () => {
      expect(alloforumHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the latest topics feed for a forum', () => {
      const value = 'https://example.alloforum.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.alloforum.com/derniers-sujets.xml',
          hint: { key: 'alloforum:latest-topics', label: 'Latest topics' },
        },
      ]

      expect(alloforumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the scheme of an http forum', () => {
      const value = 'http://1234.alloforum.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://1234.alloforum.com/derniers-sujets.xml',
          hint: { key: 'alloforum:latest-topics', label: 'Latest topics' },
        },
      ]

      expect(alloforumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the category and latest topics feeds for a category', () => {
      const value = 'https://example.alloforum.com/sample-category-c12-2.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.alloforum.com/derniers-sujets-sample-category-c12.xml',
          hint: { key: 'alloforum:category', label: 'Category' },
        },
        {
          uri: 'https://example.alloforum.com/derniers-sujets.xml',
          hint: { key: 'alloforum:latest-topics', label: 'Latest topics' },
        },
      ]

      expect(alloforumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a category slug as the page writes it', () => {
      const value = 'https://example.alloforum.com/c+plus-c12-1.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.alloforum.com/derniers-sujets-c+plus-c12.xml',
          hint: { key: 'alloforum:category', label: 'Category' },
        },
        {
          uri: 'https://example.alloforum.com/derniers-sujets.xml',
          hint: { key: 'alloforum:latest-topics', label: 'Latest topics' },
        },
      ]

      expect(alloforumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should mint lowercase route letters for a subcategory spelled in uppercase', () => {
      const value = 'https://example.alloforum.com/sample-category-C12-sample-board-S34-1.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.alloforum.com/derniers-sujets-sample-category-c12-sample-board-s34.xml',
          hint: { key: 'alloforum:subcategory', label: 'Subcategory' },
        },
        {
          uri: 'https://example.alloforum.com/derniers-sujets.xml',
          hint: { key: 'alloforum:latest-topics', label: 'Latest topics' },
        },
      ]

      expect(alloforumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the subcategory and latest topics feeds for a subcategory', () => {
      const value = 'https://example.alloforum.com/sample-category-c12-sample-board-s34-1.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.alloforum.com/derniers-sujets-sample-category-c12-sample-board-s34.xml',
          hint: { key: 'alloforum:subcategory', label: 'Subcategory' },
        },
        {
          uri: 'https://example.alloforum.com/derniers-sujets.xml',
          hint: { key: 'alloforum:latest-topics', label: 'Latest topics' },
        },
      ]

      expect(alloforumHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the latest topics hint for a latest topics feed', () => {
      const value = 'https://alicebeads.alloforum.com/derniers-sujets.xml'
      const expected: DiscoverUriHint = { key: 'alloforum:latest-topics', label: 'Latest topics' }

      expect(alloforumHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a latest topics feed as itself', async () => {
      const value = 'https://alicebeads.alloforum.com/derniers-sujets.xml'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'alloforum:latest-topics', label: 'Latest topics' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [alloforumHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
