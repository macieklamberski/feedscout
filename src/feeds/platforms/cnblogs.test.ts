import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { cnblogsHandler } from './cnblogs.js'

describe('cnblogsHandler', () => {
  describe('match', () => {
    it('should match a blog page', () => {
      expect(cnblogsHandler.match('https://www.cnblogs.com/example/', {})).toBe(true)
    })

    it('should not match the site root', () => {
      expect(cnblogsHandler.match('https://www.cnblogs.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(cnblogsHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the posts feed', () => {
      const value = 'https://www.cnblogs.com/example/'
      const expected = [
        {
          uri: 'https://www.cnblogs.com/example/rss',
          hint: { key: 'cnblogs:posts', label: 'Posts' },
        },
      ]

      expect(cnblogsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', () => {
      const value = 'https://www.cnblogs.com/c+plus/p/1.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.cnblogs.com/c+plus/rss',
          hint: { key: 'cnblogs:posts', label: 'Posts' },
        },
      ]

      expect(cnblogsHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed on the feed host without a trailing slash', () => {
      const value = 'https://feed.cnblogs.com/blog/u/12345/rss'
      const expected: DiscoverUriHint = { key: 'cnblogs:posts', label: 'Posts' }

      expect(cnblogsHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a posts feed on the feed host as itself', async () => {
      const value = 'https://feed.cnblogs.com/blog/u/12345/rss'
      const hint: DiscoverUriHint = { key: 'cnblogs:posts', label: 'Posts' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [cnblogsHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
