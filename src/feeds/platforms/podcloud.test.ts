import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { podcloudHandler } from './podcloud.js'

describe('podcloudHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice-podcast.lepodcast.fr/first-episode'],
      [false, 'https://lepodcast.fr/'],
    ]

    it.each(values)('should return %s for %s', (expected, value) => {
      expect(podcloudHandler.match(value)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      const value = 'https://example.com/'

      expect(podcloudHandler.resolve(value)).toHaveLength(0)
    })

    it('should return the show feed for an episode page', () => {
      const value = 'https://alice-podcast.lepodcast.fr/first-episode'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice-podcast.lepodcast.fr/rss',
          hint: { key: 'podcloud:podcast', label: 'Podcast' },
        },
      ]

      expect(podcloudHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for the /feed show feed', () => {
      const value = 'https://alice-podcast.lepodcast.fr/feed'
      const expected: DiscoverUriHint = { key: 'podcloud:podcast', label: 'Podcast' }

      expect(podcloudHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
