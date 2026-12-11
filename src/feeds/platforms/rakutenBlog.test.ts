import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { rakutenBlogHandler } from './rakutenBlog.js'

describe('rakutenBlogHandler', () => {
  describe('match', () => {
    it('should match a blog URL', () => {
      expect(rakutenBlogHandler.match('https://plaza.rakuten.co.jp/another/', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(rakutenBlogHandler.match('https://example.com/another/', {})).toBe(false)
    })

    it('should not match the home page', () => {
      expect(rakutenBlogHandler.match('https://plaza.rakuten.co.jp/', {})).toBe(false)
    })

    it('should not match the feed host', () => {
      expect(rakutenBlogHandler.match('https://api.plaza.rakuten.ne.jp/example/rss/', {})).toBe(
        false,
      )
    })

    it('should not match a dotted first segment', () => {
      expect(rakutenBlogHandler.match('https://plaza.rakuten.co.jp/robots.txt', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the posts feed on the api host for blog', () => {
      const value = 'https://plaza.rakuten.co.jp/another/diary/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.plaza.rakuten.ne.jp/another/rss/',
          hint: { key: 'rakuten-blog:posts', label: 'Posts' },
        },
      ]

      expect(rakutenBlogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the case of the username', async () => {
      const value = 'https://plaza.rakuten.co.jp/Example/'
      const expected: DiscoverUriEntry = {
        uri: 'https://api.plaza.rakuten.ne.jp/Example/rss/',
        hint: { key: 'rakuten-blog:posts', label: 'Posts' },
      }
      const [postsFeed] = await rakutenBlogHandler.resolve(value, {})

      expect(postsFeed).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://plaza.rakuten.co.jp/alice+bob/'
      const expected: DiscoverUriEntry = {
        uri: 'https://api.plaza.rakuten.ne.jp/alice+bob/rss/',
        hint: { key: 'rakuten-blog:posts', label: 'Posts' },
      }
      const [postsFeed] = await rakutenBlogHandler.resolve(value, {})

      expect(postsFeed).toEqual(expected)
    })

    it('should return empty array for a URL outside Rakuten Blog', () => {
      expect(rakutenBlogHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed at the blog root on the feed host', () => {
      const value = 'https://api.plaza.rakuten.ne.jp/carolpink/'
      const expected: DiscoverUriHint = { key: 'rakuten-blog:posts', label: 'Posts' }

      expect(rakutenBlogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a posts feed as itself', async () => {
      const value = 'https://api.plaza.rakuten.ne.jp/alicestaff/rss/'
      const options = {
        ...defaultPlatformOptions,
        handlers: [rakutenBlogHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.plaza.rakuten.ne.jp/alicestaff/rss/',
          hint: { key: 'rakuten-blog:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
