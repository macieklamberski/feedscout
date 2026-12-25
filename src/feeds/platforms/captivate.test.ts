import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { captivateHandler } from './captivate.js'

describe('captivateHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice-podcast.captivate.fm'],
      [false, 'https://captivate.fm'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(captivateHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(captivateHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for podcast', () => {
      const value = 'https://alice-podcast.captivate.fm'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://feeds.captivate.fm/alice-podcast/',
          hint: { key: 'captivate:podcast', label: 'Podcast' },
        },
        {
          uri: 'https://feeds.captivate.fm/alice-podcast/latest/',
          hint: { key: 'captivate:latest', label: 'Latest episode' },
        },
      ]

      expect(captivateHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a feed on the show host', () => {
      const value = 'https://bobcast.captivate.fm/feed'
      const expected: DiscoverUriHint = { key: 'captivate:podcast', label: 'Podcast' }

      expect(captivateHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
