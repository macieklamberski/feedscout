import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { hackernewsHandler } from './hackernews.js'

describe('hackernewsHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://news.ycombinator.com'],
      [false, 'https://ycombinator.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(hackernewsHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Hacker News', () => {
      expect(hackernewsHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return front page feed for root', () => {
      const value = 'https://news.ycombinator.com'
      const expected = [
        {
          uri: 'https://news.ycombinator.com/rss',
          hint: { key: 'hackernews:front', label: 'Front page' },
        },
        {
          uri: 'https://news.ycombinator.com/showrss',
          hint: { key: 'hackernews:show', label: 'Show HN' },
        },
        {
          uri: 'https://news.ycombinator.com/bigrss',
          hint: { key: 'hackernews:front-full', label: 'Full front page' },
        },
      ]

      expect(hackernewsHandler.resolve(value)).toEqual(expected)
    })

    it('should return Show HN feed for the show page', () => {
      const value = 'https://news.ycombinator.com/show'
      const expected = [
        {
          uri: 'https://news.ycombinator.com/showrss',
          hint: { key: 'hackernews:show', label: 'Show HN' },
        },
        {
          uri: 'https://news.ycombinator.com/rss',
          hint: { key: 'hackernews:front', label: 'Front page' },
        },
        {
          uri: 'https://news.ycombinator.com/bigrss',
          hint: { key: 'hackernews:front-full', label: 'Full front page' },
        },
      ]

      expect(hackernewsHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the front key for the front page feed', () => {
      const value = 'https://news.ycombinator.com/rss'
      const expected: DiscoverUriHint = { key: 'hackernews:front', label: 'Front page' }

      expect(hackernewsHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
