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

    const values: Array<[boolean, string]> = [
      [true, 'https://mypaper.pchome.com.tw/alice/post/1312381664'],
      [true, 'https://mypaper.m.pchome.com.tw/alice'],
      [false, 'https://mypaper.pchome.com.tw/'],
      [false, 'https://mypaper.pchome.com.tw/oops.htm'],
      [false, 'https://www.pchome.com.tw/alice'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(pchomeHandler.match(url, {})).toBe(expected)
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

    it('should return the category feed first for another spelling of a category page', async () => {
      const expected: DiscoverUriEntry = {
        uri: 'https://mypaper.pchome.com.tw/alice/rss?cid=14',
        hint: { key: 'pchome:category', label: 'Category' },
      }

      for (const value of [
        'https://mypaper.m.pchome.com.tw/alice/category/14',
        'https://mypaper.pchome.com.tw/alice/Category/14',
      ]) {
        const [categoryFeed] = await pchomeHandler.resolve(value, {})

        expect(categoryFeed).toEqual(expected)
      }
    })

    it('should return only the posts feed for a category segment without a numeric id', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://mypaper.pchome.com.tw/alice/rss',
          hint: { key: 'pchome:posts', label: 'Posts' },
        },
      ]

      expect(pchomeHandler.resolve('https://mypaper.pchome.com.tw/alice/category/new', {})).toEqual(
        expected,
      )
      expect(pchomeHandler.resolve('https://mypaper.pchome.com.tw/alice/category', {})).toEqual(
        expected,
      )
    })

    it('should keep the case of the username', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://mypaper.pchome.com.tw/Alice_01/rss',
          hint: { key: 'pchome:posts', label: 'Posts' },
        },
      ]

      expect(pchomeHandler.resolve('https://mypaper.pchome.com.tw/Alice_01', {})).toEqual(expected)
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
