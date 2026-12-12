import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { aladinHandler } from './aladin.js'

describe('aladinHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://blog.aladin.co.kr/712345678/'],
      [false, 'https://www.aladin.co.kr/alice'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(aladinHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(aladinHandler.resolve('https://example.com/alice', {})).toHaveLength(0)
    })

    it('should return the blog feed for a blog page', () => {
      const value = 'https://blog.aladin.co.kr/alice/12345678'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.aladin.co.kr/alice/rss',
          hint: { key: 'aladin:posts', label: 'Posts' },
        },
      ]

      expect(aladinHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', () => {
      const value = 'https://blog.aladin.co.kr/c+plus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.aladin.co.kr/c+plus/rss',
          hint: { key: 'aladin:posts', label: 'Posts' },
        },
      ]

      expect(aladinHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the category feed before the blog feed for a category page', () => {
      const value = 'https://blog.aladin.co.kr/alice/category/12345678?communitytype=MyList'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.aladin.co.kr/alice/category/12345678/rss',
          hint: { key: 'aladin:category', label: 'Category' },
        },
        {
          uri: 'https://blog.aladin.co.kr/alice/rss',
          hint: { key: 'aladin:posts', label: 'Posts' },
        },
      ]

      expect(aladinHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a blog feed', () => {
      const value = 'https://blog.aladin.co.kr/alice/rss'
      const expected: DiscoverUriHint = { key: 'aladin:posts', label: 'Posts' }

      expect(aladinHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a blog feed as itself', async () => {
      const value = 'https://blog.aladin.co.kr/alice/rss'
      const hint: DiscoverUriHint = { key: 'aladin:posts', label: 'Posts' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [aladinHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
