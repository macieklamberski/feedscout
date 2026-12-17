import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { atyponHandler } from './atypon.js'

describe('atyponHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://dl.acm.org/toc/tog/current'],
      [false, 'https://dl.acm.org/doi/10.1145/3592433'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(atyponHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(atyponHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return journal feed for journal page', () => {
      const value = 'https://www.tandfonline.com/toc/tprs20/current'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.tandfonline.com/action/showFeed?type=etoc&feed=rss&jc=tprs20',
          hint: { key: 'atypon:journal', label: 'Journal', format: 'rdf' },
        },
        {
          uri: 'https://www.tandfonline.com/action/showFeed?type=axatoc&feed=rss&jc=tprs20',
          hint: { key: 'atypon:ahead-of-print', label: 'Ahead of print', format: 'rdf' },
        },
      ]

      expect(atyponHandler.resolve(value)).toEqual(expected)
    })

    it('should return journal and most cited feeds for Wiley journal page', () => {
      const value = 'https://onlinelibrary.wiley.com/journal/15406261'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://onlinelibrary.wiley.com/feed/15406261/most-recent',
          hint: { key: 'atypon:journal', label: 'Journal', format: 'rss' },
        },
        {
          uri: 'https://onlinelibrary.wiley.com/action/showFeed?type=axatoc&feed=rss&jc=15406261',
          hint: { key: 'atypon:ahead-of-print', label: 'Ahead of print', format: 'rdf' },
        },
        {
          uri: 'https://onlinelibrary.wiley.com/feed/15406261/most-cited',
          hint: { key: 'atypon:most-cited', label: 'Most cited', format: 'rss' },
        },
      ]

      expect(atyponHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the journal hint for the most recent feed on Wiley', () => {
      const value = 'https://onlinelibrary.wiley.com/feed/16136829/most-recent'
      const expected: DiscoverUriHint = {
        key: 'atypon:journal',
        label: 'Journal',
        format: 'rss',
      }

      expect(atyponHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
