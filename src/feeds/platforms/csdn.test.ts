import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { csdnHandler } from './csdn.js'

describe('csdnHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://blog.csdn.net/csdnnews'],
      [false, 'https://www.csdn.net/'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(csdnHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(csdnHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://blog.csdn.net/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://rss.csdn.net/c+plus/rss/map',
        hint: { key: 'csdn:blog', label: 'Blog' },
      }
      const [feed] = await csdnHandler.resolve(value, {})

      expect(feed).toEqual(expected)
    })

    it('should return empty array for a URL outside the platform', () => {
      expect(csdnHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return an https feed for an http blog page', () => {
      const value = 'http://blog.csdn.net/csdnnews'
      const expected = [
        {
          uri: 'https://rss.csdn.net/csdnnews/rss/map',
          hint: { key: 'csdn:blog', label: 'Blog' },
        },
      ]

      expect(csdnHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for user blog', () => {
      const value = 'https://blog.csdn.net/csdnnews'
      const expected = [
        {
          uri: 'https://rss.csdn.net/csdnnews/rss/map',
          hint: { key: 'csdn:blog', label: 'Blog' },
        },
      ]

      expect(csdnHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for user blog with subpath', () => {
      const value = 'https://blog.csdn.net/csdnnews/article/details/12345'
      const expected = [
        {
          uri: 'https://rss.csdn.net/csdnnews/rss/map',
          hint: { key: 'csdn:blog', label: 'Blog' },
        },
      ]

      expect(csdnHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for root page', () => {
      const value = 'https://blog.csdn.net/'

      expect(csdnHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a list feed on blog.csdn.net', () => {
      const value = 'https://blog.csdn.net/csdnnews/rss/list'
      const expected: DiscoverUriHint = { key: 'csdn:blog', label: 'Blog' }

      expect(csdnHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a list feed on blog.csdn.net as itself', async () => {
      const value = 'https://blog.csdn.net/csdnnews/rss/list'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'csdn:blog', label: 'Blog' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [csdnHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
