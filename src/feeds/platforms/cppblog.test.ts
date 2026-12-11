import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { cppblogHandler } from './cppblog.js'

describe('cppblogHandler', () => {
  describe('match', () => {
    it('should match a blog page', () => {
      expect(cppblogHandler.match('http://www.cppblog.com/alice/', {})).toBe(true)
    })

    it('should not match the site root', () => {
      expect(cppblogHandler.match('http://www.cppblog.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'http://www.cppblog.com/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'http://www.cppblog.com/c+plus/rss.aspx',
        hint: { key: 'cppblog:posts', label: 'Posts' },
      }
      const [feed] = await cppblogHandler.resolve(value, {})

      expect(feed).toEqual(expected)
    })

    it('should return empty array for a URL outside the platform', () => {
      expect(cppblogHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the posts and comments feeds for a blog', () => {
      const value = 'http://www.cppblog.com/alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.cppblog.com/alice/rss.aspx',
          hint: { key: 'cppblog:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.cppblog.com/alice/CommentsRSS.aspx',
          hint: { key: 'cppblog:comments', label: 'Comments' },
        },
      ]

      expect(cppblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return http feeds on the www host for an https apex page', () => {
      const value = 'https://cppblog.com/alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.cppblog.com/alice/rss.aspx',
          hint: { key: 'cppblog:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.cppblog.com/alice/CommentsRSS.aspx',
          hint: { key: 'cppblog:comments', label: 'Comments' },
        },
      ]

      expect(cppblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should spell the user as the page links its feed', () => {
      const value = 'http://www.cppblog.com/alicecode/category/5356.html'
      const content =
        '<link id="RSSLink" rel="alternate" href="http://www.cppblog.com/AliceCode/rss.aspx" />'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.cppblog.com/AliceCode/category/5356.html/rss',
          hint: { key: 'cppblog:category', label: 'Category' },
        },
        {
          uri: 'http://www.cppblog.com/AliceCode/rss.aspx',
          hint: { key: 'cppblog:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.cppblog.com/AliceCode/CommentsRSS.aspx',
          hint: { key: 'cppblog:comments', label: 'Comments' },
        },
      ]

      expect(cppblogHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should follow the feed link when the URL is an alias of another blog', () => {
      const value = 'http://www.cppblog.com/aliasname/'
      const content =
        '<link id="RSSLink" rel="alternate" href="http://www.cppblog.com/alice/rss.aspx" />'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.cppblog.com/alice/rss.aspx',
          hint: { key: 'cppblog:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.cppblog.com/alice/CommentsRSS.aspx',
          hint: { key: 'cppblog:comments', label: 'Comments' },
        },
      ]

      expect(cppblogHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the category feed first for a category page', () => {
      const value = 'http://www.cppblog.com/alice/category/5356.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.cppblog.com/alice/category/5356.html/rss',
          hint: { key: 'cppblog:category', label: 'Category' },
        },
        {
          uri: 'http://www.cppblog.com/alice/rss.aspx',
          hint: { key: 'cppblog:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.cppblog.com/alice/CommentsRSS.aspx',
          hint: { key: 'cppblog:comments', label: 'Comments' },
        },
      ]

      expect(cppblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the favorites feed first for a favorite page', () => {
      const value = 'http://www.cppblog.com/alice/favorite/1914.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.cppblog.com/alice/favorite/1914.html/rss',
          hint: { key: 'cppblog:favorites', label: 'Favorites' },
        },
        {
          uri: 'http://www.cppblog.com/alice/rss.aspx',
          hint: { key: 'cppblog:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.cppblog.com/alice/CommentsRSS.aspx',
          hint: { key: 'cppblog:comments', label: 'Comments' },
        },
      ]

      expect(cppblogHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts key for a capitalized posts feed on the https apex', () => {
      const value = 'https://cppblog.com/alice/Rss.aspx'
      const expected: DiscoverUriHint = { key: 'cppblog:posts', label: 'Posts' }

      expect(cppblogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a capitalized posts feed on the https apex as itself', async () => {
      const value = 'https://cppblog.com/alice/Rss.aspx'
      const hint: DiscoverUriHint = { key: 'cppblog:posts', label: 'Posts' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [cppblogHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
