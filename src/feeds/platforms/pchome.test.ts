import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { pchomeHandler } from './pchome.js'

describe('pchomeHandler', () => {
  describe('match', () => {
    it('should match a paper page', () => {
      expect(pchomeHandler.match('https://mypaper.pchome.com.tw/alice', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(pchomeHandler.match('https://example.com/alice', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside PChome', () => {
      expect(pchomeHandler.resolve('https://example.com/alice', {})).toHaveLength(0)
    })

    it('should return the posts feed for a paper page', () => {
      const value = 'https://mypaper.m.pchome.com.tw/alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://mypaper.pchome.com.tw/alice/rss',
          hint: { key: 'pchome:posts', label: 'Posts' },
        },
      ]

      expect(pchomeHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the category and posts feeds for a category page', () => {
      const value = 'https://mypaper.pchome.com.tw/alice/category/14'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://mypaper.pchome.com.tw/alice/rss?cid=14',
          hint: { key: 'pchome:category', label: 'Category' },
        },
        {
          uri: 'https://mypaper.pchome.com.tw/alice/rss',
          hint: { key: 'pchome:posts', label: 'Posts' },
        },
      ]

      expect(pchomeHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the category hint for a category feed', () => {
      const value = 'https://mypaper.pchome.com.tw/bob/rss?cid=55'
      const expected: DiscoverUriHint = { key: 'pchome:category', label: 'Category' }

      expect(pchomeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a posts feed as itself', async () => {
      const value = 'https://mypaper.pchome.com.tw/carol123/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [pchomeHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'pchome:posts', label: 'Posts' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
