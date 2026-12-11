import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type IsProgrammerUrl, isProgrammerHandler, parseIsProgrammerUrl } from './isProgrammer.js'

describe('parseIsProgrammerUrl', () => {
  it('should return the blog for a blog home page', () => {
    const expected: IsProgrammerUrl = { kind: 'blog', blog: 'alice' }

    expect(parseIsProgrammerUrl('http://alice.is-programmer.com/')).toEqual(expected)
  })

  it('should return the post for a post page', () => {
    const expected: IsProgrammerUrl = { kind: 'post', blog: 'alice', postId: '12345' }

    expect(parseIsProgrammerUrl('http://alice.is-programmer.com/posts/12345.html')).toEqual(
      expected,
    )
  })

  it('should return undefined for a host below a blog subdomain', () => {
    expect(parseIsProgrammerUrl('http://www.alice.is-programmer.com/')).toBeUndefined()
  })
})

describe('isProgrammerHandler', () => {
  describe('match', () => {
    it('should return true for a blog page', () => {
      expect(isProgrammerHandler.match('http://alice.is-programmer.com/')).toBe(true)
    })

    it('should return false for the www host', () => {
      expect(isProgrammerHandler.match('http://www.is-programmer.com/')).toBe(false)
    })

    it('should return true for a blog page with its own favicon', () => {
      const content =
        '<link rel="shortcut icon" type="image/x-icon" href="http://alice.is-programmer.com/user_files/Alice/config/favicon.ico" />'

      expect(isProgrammerHandler.match('http://alice.is-programmer.com/', content)).toBe(true)
    })

    it('should return false for the sign-up page an unregistered name answers', () => {
      const content =
        '<link rel="shortcut icon" type="image/x-icon" href="http://alice.is-programmer.com/user_files/index/config/favicon.ico" />'

      expect(isProgrammerHandler.match('http://alice.is-programmer.com/', content)).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return an empty array for a URL outside is-Programmer', () => {
      expect(isProgrammerHandler.resolve('http://example.com/')).toHaveLength(0)
    })

    it('should return the blog feeds for a blog page', () => {
      const value = 'http://alice.is-programmer.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.is-programmer.com/feed',
          hint: { key: 'is-programmer:posts', label: 'Posts' },
        },
        {
          uri: 'http://alice.is-programmer.com/comments.rss',
          hint: { key: 'is-programmer:comments', label: 'Comments' },
        },
        {
          uri: 'http://alice.is-programmer.com/messages.rss',
          hint: { key: 'is-programmer:messages', label: 'Messages' },
        },
        {
          uri: 'http://alice.is-programmer.com/site.rss',
          hint: { key: 'is-programmer:site', label: 'Site' },
        },
      ]

      expect(isProgrammerHandler.resolve(value)).toEqual(expected)
    })

    it('should return the post comments feed and the blog feeds for a post page', () => {
      const value = 'http://alice.is-programmer.com/posts/12345.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.is-programmer.com/posts/12345.rss',
          hint: { key: 'is-programmer:post-comments', label: 'Post comments' },
        },
        {
          uri: 'http://alice.is-programmer.com/feed',
          hint: { key: 'is-programmer:posts', label: 'Posts' },
        },
        {
          uri: 'http://alice.is-programmer.com/comments.rss',
          hint: { key: 'is-programmer:comments', label: 'Comments' },
        },
        {
          uri: 'http://alice.is-programmer.com/messages.rss',
          hint: { key: 'is-programmer:messages', label: 'Messages' },
        },
        {
          uri: 'http://alice.is-programmer.com/site.rss',
          hint: { key: 'is-programmer:site', label: 'Site' },
        },
      ]

      expect(isProgrammerHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed at /?format=rss', () => {
      const value = 'http://dave.is-programmer.com/?format=rss'
      const expected: DiscoverUriHint = { key: 'is-programmer:posts', label: 'Posts' }

      expect(isProgrammerHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a post comments feed as itself', async () => {
      const value = 'http://joe.is-programmer.com/posts/17753.rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [isProgrammerHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://joe.is-programmer.com/posts/17753.rss',
          hint: { key: 'is-programmer:post-comments', label: 'Post comments' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
