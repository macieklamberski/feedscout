import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { overblogHandler } from './overblog.js'

describe('overblogHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.over-blog.com/'],
      [false, 'https://over-blog.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(overblogHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Overblog', () => {
      expect(overblogHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return posts feed for blog', () => {
      const value = 'https://alice.over-blog.com/2014/02/meuble-cuisine.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.over-blog.com/rss',
          hint: { key: 'overblog:posts', label: 'Posts' },
        },
      ]

      expect(overblogHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the http scheme of the blog', () => {
      const value = 'http://alice.over-blog.fr/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.over-blog.fr/rss',
          hint: { key: 'overblog:posts', label: 'Posts' },
        },
      ]

      expect(overblogHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a feed on over.blog', () => {
      const value = 'https://alice.over.blog/rss'
      const expected: DiscoverUriHint = { key: 'overblog:posts', label: 'Posts' }

      expect(overblogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
