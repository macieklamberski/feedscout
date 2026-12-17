import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { mataroaHandler } from './mataroa.js'

describe('mataroaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.mataroa.blog'],
      [false, 'https://mataroa.blog'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(mataroaHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Mataroa', () => {
      expect(mataroaHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for blog', () => {
      const value = 'https://alice.mataroa.blog'
      const expected = [
        {
          uri: 'https://alice.mataroa.blog/rss/',
          hint: { key: 'mataroa:blog', label: 'Blog' },
        },
      ]

      expect(mataroaHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a blog feed', () => {
      const value = 'https://alice.mataroa.blog/rss/'
      const expected: DiscoverUriHint = { key: 'mataroa:blog', label: 'Blog' }

      expect(mataroaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
