import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { tistoryHandler } from './tistory.js'

describe('tistoryHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.tistory.com'],
      [false, 'https://tistory.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(tistoryHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Tistory', () => {
      expect(tistoryHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for blog', () => {
      const value = 'https://alice.tistory.com'
      const expected = [
        {
          uri: 'https://alice.tistory.com/rss',
          hint: { key: 'tistory:blog', label: 'Blog' },
        },
      ]

      expect(tistoryHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for the feed path', () => {
      const value = 'https://alice.tistory.com/feed'
      const expected: DiscoverUriHint = { key: 'tistory:blog', label: 'Blog' }

      expect(tistoryHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
