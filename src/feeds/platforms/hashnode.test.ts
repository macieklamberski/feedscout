import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { hashnodeHandler } from './hashnode.js'

describe('hashnodeHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.hashnode.dev'],
      [false, 'https://hashnode.dev'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(hashnodeHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Hashnode', () => {
      expect(hashnodeHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for blog', () => {
      const value = 'https://example.hashnode.dev'
      const expected = [
        {
          uri: 'https://example.hashnode.dev/rss.xml',
          hint: { key: 'hashnode:blog', label: 'Blog' },
        },
      ]

      expect(hashnodeHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog key for a blog feed on hashnode.com', () => {
      const value = 'https://example.hashnode.com/rss.xml'
      const expected: DiscoverUriHint = { key: 'hashnode:blog', label: 'Blog' }

      expect(hashnodeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
