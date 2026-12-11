import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { bingHandler } from './bing.js'

describe('bingHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.bing.com/search?q=feedscout'],
      [true, 'https://bing.com/search?q=feedscout'],
      [true, 'https://www.bing.com/Search?q=feedscout'],
      [false, 'https://example.com/search?q=feedscout'],
      [false, 'https://www.bing.com/search?form=QBLH'],
      [false, 'https://www.bing.com/images/search?q=cat'],
      [false, 'https://www.bing.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(bingHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Bing', () => {
      expect(bingHandler.resolve('https://example.com/search?q=feedscout', {})).toHaveLength(0)
    })

    it('should return the search feed for a search page', () => {
      const value = 'https://www.bing.com/search?q=feedscout&form=QBLH'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.bing.com/search?format=rss&q=feedscout',
          hint: { key: 'bing:search', label: 'Search' },
        },
      ]

      expect(bingHandler.resolve(value, {})).toEqual(expected)
    })

    it('should write the query of a search page as a query value', () => {
      const value = 'https://www.bing.com/search?q=site%3Agithub.io+c%2B%2B'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.bing.com/search?format=rss&q=site:github.io%20c%2B%2B',
          hint: { key: 'bing:search', label: 'Search' },
        },
      ]

      expect(bingHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the news search feed for a news search page', () => {
      const value = 'https://www.bing.com/news/search?q=rss&FORM=HDRSC6'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.bing.com/news/search?q=rss&format=rss',
          hint: { key: 'bing:news', label: 'News search' },
        },
      ]

      expect(bingHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the cn.bing.com host', () => {
      const value = 'https://cn.bing.com/news/search?q=rss'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://cn.bing.com/news/search?q=rss&format=rss',
          hint: { key: 'bing:news', label: 'News search' },
        },
      ]

      expect(bingHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the search hint for a search feed', () => {
      const value = 'https://www.bing.com/search?q=rss&format=rss'
      const expected: DiscoverUriHint = { key: 'bing:search', label: 'Search' }

      expect(bingHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
