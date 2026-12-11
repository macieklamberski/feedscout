import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { bloggangHandler } from './bloggang.js'

describe('bloggangHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://bob.bloggang.com/'],
      [true, 'https://www.bloggang.com/mainblog.php?id=bob'],
      [false, 'https://www.bloggang.com/'],
      [false, 'https://example.com/'],
      [true, 'https://carol_home.bloggang.com/'],
      [true, 'https://www.bloggang.com/mainblog.php?id=alice'],
      [true, 'https://bloggang.com/mainblog.php?id=alice'],
      [true, 'https://www.bloggang.com/viewdiary.php?id=alice&group=1'],
      [false, 'https://a.alice.bloggang.com/'],
      [false, 'https://m.bloggang.com/mainblog.php?id=someone'],
      [false, 'https://www.bloggang.com/follow.php?id=alice'],
      [false, 'https://www.bloggang.com/admin/mainblog.php?id=alice'],
      [false, 'https://www.bloggang.com/mainblog.php'],
      [false, 'https://www.bloggang.com/mainblog.php?id=alice.example.com/x'],
      [false, 'https://example.com/mainblog.php?id=alice'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(bloggangHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Bloggang', () => {
      expect(bloggangHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should keep the scheme of an http blog page', () => {
      const value = 'http://www.bloggang.com/mainblog.php?id=alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.bloggang.com/rss',
          hint: { key: 'bloggang:posts', label: 'Posts' },
        },
      ]

      expect(bloggangHandler.resolve(value, {})).toEqual(expected)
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

    it('should return the posts feed for a post page on www', () => {
      const value = 'https://www.bloggang.com/viewblog.php?id=alice&date=25-11-2007&group=1&gblog=3'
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
