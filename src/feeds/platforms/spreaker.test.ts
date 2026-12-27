import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { spreakerHandler } from './spreaker.js'

describe('spreakerHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.spreaker.com/podcast/spreaker-live-show--1433865'],
      [false, 'https://spreaker.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(spreakerHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Spreaker', () => {
      expect(spreakerHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for podcast', () => {
      const value = 'https://www.spreaker.com/podcast/spreaker-live-show--1433865'
      const expected = [
        {
          uri: 'https://www.spreaker.com/show/1433865/episodes/feed',
          hint: { key: 'spreaker:podcast', label: 'Podcast' },
        },
      ]

      expect(spreakerHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a show feed', () => {
      const value = 'https://www.spreaker.com/show/12345/episodes/feed'
      const expected: DiscoverUriHint = { key: 'spreaker:podcast', label: 'Podcast' }

      expect(spreakerHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
