import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { blogHuHandler } from './blogHu.js'

describe('blogHuHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://bob.blog.hu/'],
      [true, 'https://www.blog.hu/User/654321/'],
      [false, 'https://blog.hu/user/alice'],
      [false, 'https://blog.hu/'],
      [false, 'https://www.blog.hu/'],
      [false, 'https://a.bob.blog.hu/'],
      [false, 'https://example.com/user/654321'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(blogHuHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside blog.hu', () => {
      expect(blogHuHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return posts and comments feeds for a blog', () => {
      const value = 'https://bob.blog.hu/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bob.blog.hu/rss2',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://bob.blog.hu/atom',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://bob.blog.hu/comments/rss2',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'rss' },
        },
        {
          uri: 'https://bob.blog.hu/comments/atom',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'atom' },
        },
      ]

      expect(blogHuHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the post comments feeds first for a post page', () => {
      const value = 'https://example.blog.hu/2013/06/30/example_post'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.blog.hu/2013/06/30/example_post/rss2',
          hint: { key: 'blog-hu:post-comments', label: 'Post comments', format: 'rss' },
        },
        {
          uri: 'https://example.blog.hu/2013/06/30/example_post/atom',
          hint: { key: 'blog-hu:post-comments', label: 'Post comments', format: 'atom' },
        },
        {
          uri: 'https://example.blog.hu/rss2',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.blog.hu/atom',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://example.blog.hu/comments/rss2',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'rss' },
        },
        {
          uri: 'https://example.blog.hu/comments/atom',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'atom' },
        },
      ]

      expect(blogHuHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the tag feeds first for a tag page', () => {
      const value = 'http://example.blog.hu/tags/example%20tag'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.blog.hu/rss/tags/example%20tag',
          hint: { key: 'blog-hu:tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'http://example.blog.hu/atom/tags/example%20tag',
          hint: { key: 'blog-hu:tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'http://example.blog.hu/rss2',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://example.blog.hu/atom',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://example.blog.hu/comments/rss2',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'rss' },
        },
        {
          uri: 'http://example.blog.hu/comments/atom',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'atom' },
        },
      ]

      expect(blogHuHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a tag as the page writes it', async () => {
      const value = 'https://example.blog.hu/tags/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.blog.hu/rss/tags/c+plus',
        hint: { key: 'blog-hu:tag', label: 'Tag', format: 'rss' },
      }
      const [tagFeed] = await blogHuHandler.resolve(value, {})

      expect(tagFeed).toEqual(expected)
    })

    it('should return the user feed for a user profile', () => {
      const value = 'https://blog.hu/user/654321'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.hu/user/654321/rss',
          hint: { key: 'blog-hu:user', label: 'User activity' },
        },
      ]

      expect(blogHuHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the scheme of an http blog page', () => {
      const value = 'http://bob.blog.hu/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://bob.blog.hu/rss2',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://bob.blog.hu/atom',
          hint: { key: 'blog-hu:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://bob.blog.hu/comments/rss2',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'rss' },
        },
        {
          uri: 'http://bob.blog.hu/comments/atom',
          hint: { key: 'blog-hu:comments', label: 'Comments', format: 'atom' },
        },
      ]

      expect(blogHuHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the apex user feed for a user profile on www over http', () => {
      const value = 'http://www.blog.hu/user/654321'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.hu/user/654321/rss',
          hint: { key: 'blog-hu:user', label: 'User activity' },
        },
      ]

      expect(blogHuHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the posts feed at /xml/rss2', () => {
      const value = 'https://example.blog.hu/xml/rss2'
      const expected: DiscoverUriHint = { key: 'blog-hu:posts', label: 'Posts', format: 'rss' }

      expect(blogHuHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a user feed with a token as itself', async () => {
      const value = 'https://blog.hu/user/12345/rss?token=0123456789abcdef'
      const options = {
        ...defaultPlatformOptions,
        handlers: [blogHuHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.hu/user/12345/rss?token=0123456789abcdef',
          hint: { key: 'blog-hu:user', label: 'User activity' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
