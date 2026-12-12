import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { TumblrUrl } from './tumblr.js'
import { parseTumblrUrl, tumblrHandler } from './tumblr.js'

describe('parseTumblrUrl', () => {
  it('should return the blog for a blog subdomain', () => {
    const expected: TumblrUrl = { kind: 'blog', blog: 'example' }

    expect(parseTumblrUrl('https://example.tumblr.com')).toEqual(expected)
  })

  it('should return the tag for a tagged page', () => {
    const expected: TumblrUrl = { kind: 'tag', blog: 'example', tag: 'updates' }

    expect(parseTumblrUrl('https://example.tumblr.com/tagged/updates')).toEqual(expected)
  })

  it('should return undefined for a www.tumblr.com/blog path without a blog', () => {
    expect(parseTumblrUrl('https://www.tumblr.com/blog/view')).toBeUndefined()
  })
})

describe('tumblrHandler', () => {
  describe('resolve', () => {
    it('should return an empty array for a path blog that is not one host label', () => {
      const value = 'https://www.tumblr.com/alice@example.org'

      expect(tumblrHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return the posts, theme posts and podcast feeds for blog', () => {
      const value = 'https://example.tumblr.com'
      const expected = [
        { uri: 'https://example.tumblr.com/rss', hint: { key: 'tumblr:posts', label: 'Posts' } },
        {
          uri: 'https://example.tumblr.com/?format=rss',
          hint: { key: 'tumblr:theme-posts', label: 'Theme posts' },
        },
        {
          uri: 'https://example.tumblr.com/podcast',
          hint: { key: 'tumblr:podcast', label: 'Podcast' },
        },
      ]

      expect(tumblrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return tagged feed URL for tag page', () => {
      const value = 'https://example.tumblr.com/tagged/photography'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.tumblr.com/tagged/photography/rss',
          hint: { key: 'tumblr:tag', label: 'Tag' },
        },
        {
          uri: 'https://example.tumblr.com/rss',
          hint: { key: 'tumblr:posts', label: 'Posts' },
        },
        {
          uri: 'https://example.tumblr.com/?format=rss',
          hint: { key: 'tumblr:theme-posts', label: 'Theme posts' },
        },
        {
          uri: 'https://example.tumblr.com/podcast',
          hint: { key: 'tumblr:podcast', label: 'Podcast' },
        },
      ]

      expect(tumblrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a tag as the page writes it', async () => {
      const value = 'https://example.tumblr.com/tagged/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.tumblr.com/tagged/c+plus/rss',
        hint: { key: 'tumblr:tag', label: 'Tag' },
      }
      const [tagFeed] = await tumblrHandler.resolve(value, {})

      expect(tagFeed).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed under rss', () => {
      const value = 'https://example.tumblr.com/podcast/rss'
      const expected: DiscoverUriHint = { key: 'tumblr:podcast', label: 'Podcast' }

      expect(tumblrHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a theme posts feed as itself', async () => {
      const value = 'https://example.tumblr.com/?format=rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [tumblrHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.tumblr.com/?format=rss',
          hint: { key: 'tumblr:theme-posts', label: 'Theme posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
