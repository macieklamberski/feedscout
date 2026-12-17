import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { postachioHandler } from './postachio.js'

describe('postachioHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.postach.io'],
      [false, 'https://postach.io'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(postachioHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Postach.io', () => {
      expect(postachioHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return posts feed for site', () => {
      const value = 'https://alice.postach.io/post/some-post'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.postach.io/feed.xml',
          hint: { key: 'postachio:posts', label: 'Posts' },
        },
      ]

      expect(postachioHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the extensionless posts feed', () => {
      const value = 'https://alice.postach.io/feed'
      const expected: DiscoverUriHint = { key: 'postachio:posts', label: 'Posts' }

      expect(postachioHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
