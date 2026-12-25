import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { podigeeHandler } from './podigee.js'

describe('podigeeHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.podigee.io'],
      [false, 'https://podigee.io'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(podigeeHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Podigee', () => {
      expect(podigeeHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return podcast feed for show', () => {
      const value = 'https://alice.podigee.io'
      const expected = [
        {
          uri: 'https://alice.podigee.io/feed/mp3',
          hint: { key: 'podigee:podcast', label: 'Podcast' },
        },
      ]

      expect(podigeeHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for the mp3 feed', () => {
      const value = 'https://alice.podigee.io/feed/mp3'
      const expected: DiscoverUriHint = { key: 'podigee:podcast', label: 'Podcast' }

      expect(podigeeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
