import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { bloggangHandler } from './bloggang.js'

describe('bloggangHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://bob.bloggang.com/'],
      [false, 'https://www.bloggang.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(bloggangHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Bloggang', () => {
      expect(bloggangHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the posts feed for a blog subdomain', () => {
      const value = 'https://alice.bloggang.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.bloggang.com/rss',
          hint: { key: 'bloggang:posts', label: 'Posts' },
        },
      ]

      expect(bloggangHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed', () => {
      const value = 'https://alice.bloggang.com/rss'
      const expected: DiscoverUriHint = { key: 'bloggang:posts', label: 'Posts' }

      expect(bloggangHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a posts feed as itself', async () => {
      const value = 'https://alice.bloggang.com/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [bloggangHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.bloggang.com/rss',
          hint: { key: 'bloggang:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
