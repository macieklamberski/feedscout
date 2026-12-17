import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { aushaHandler } from './ausha.js'

describe('aushaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://podcast.ausha.co/example-show'],
      [false, 'https://www.ausha.co/example-show'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(aushaHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(aushaHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return the feed read from the page content', () => {
      const value = 'https://podcast.ausha.co/example-show'
      const content = '{"key":"rss","url":"https://feed.ausha.co/VODwGU7PMQGG","position":0}'
      const expected = [
        {
          uri: 'https://feed.ausha.co/VODwGU7PMQGG',
          hint: { key: 'ausha:podcast', label: 'Podcast' },
        },
      ]

      expect(aushaHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return empty array when no content provided', () => {
      const value = 'https://podcast.ausha.co/example-show'

      expect(aushaHandler.resolve(value)).toHaveLength(0)
    })

    it('should return empty array when the feed id is not in the content', () => {
      const value = 'https://podcast.ausha.co/example-show'
      const content = '<html><body>No feed here</body></html>'

      expect(aushaHandler.resolve(value, { content })).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed', () => {
      const value = 'https://feed.ausha.co/abc123'
      const expected: DiscoverUriHint = { key: 'ausha:podcast', label: 'Podcast' }

      expect(aushaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
