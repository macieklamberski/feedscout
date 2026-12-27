import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { royalroadHandler } from './royalroad.js'

describe('royalroadHandler', () => {
  describe('match', () => {
    it('should match a fiction page', () => {
      const value = 'https://www.royalroad.com/fiction/21220/mother-of-learning'

      expect(royalroadHandler.match(value)).toBe(true)
    })

    it('should not match a fiction list', () => {
      const value = 'https://www.royalroad.com/fictions/latest-updates'

      expect(royalroadHandler.match(value)).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the fiction feed for a chapter page', () => {
      const value =
        'https://www.royalroad.com/fiction/21220/mother-of-learning/chapter/301778/1-good-morning-brother'
      const expected = [
        {
          uri: 'https://www.royalroad.com/syndication/21220',
          hint: { key: 'royalroad:fiction', label: 'Fiction' },
        },
      ]

      expect(royalroadHandler.resolve(value)).toEqual(expected)
    })

    it('should return an empty array without a fiction id', () => {
      expect(royalroadHandler.resolve('https://www.royalroad.com/profile/123456')).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the fiction hint for a fiction feed under the fiction path', () => {
      const value = 'https://www.royalroad.com/fiction/syndication/12345'
      const expected: DiscoverUriHint = { key: 'royalroad:fiction', label: 'Fiction' }

      expect(royalroadHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
