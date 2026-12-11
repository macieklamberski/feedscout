import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { duckWebcomicsHandler } from './duckWebcomics.js'

describe('duckWebcomicsHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.theduckwebcomics.com/Alice_Tales/'],
      [false, 'https://www.theduckwebcomics.com/favicon.ico'],
      [false, 'https://www.theduckwebcomics.com/'],
      [false, 'https://example.com/Alice_Tales/'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(duckWebcomicsHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the comic feed on the page origin', () => {
      const value = 'https://theduckwebcomics.com/Alice_Tales/1234567/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://theduckwebcomics.com/alice_tales/rss/',
          hint: { key: 'duck-webcomics:comic', label: 'Comic' },
        },
      ]

      expect(duckWebcomicsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the scheme of an http page', () => {
      const value = 'http://www.theduckwebcomics.com/Alice_Tales/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.theduckwebcomics.com/alice_tales/rss/',
          hint: { key: 'duck-webcomics:comic', label: 'Comic' },
        },
      ]

      expect(duckWebcomicsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array when the URL names no comic', () => {
      expect(duckWebcomicsHandler.resolve('https://www.theduckwebcomics.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the comic hint for a comic feed', () => {
      const value = 'https://www.theduckwebcomics.com/hats/rss/'
      const expected: DiscoverUriHint = { key: 'duck-webcomics:comic', label: 'Comic' }

      expect(duckWebcomicsHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
