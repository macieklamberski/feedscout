import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { weeblyHandler } from './weebly.js'

describe('weeblyHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.weebly.com'],
      [false, 'https://blog.example.weebly.com'],
      [false, 'https://weebly.com'],
      [false, 'https://www.weebly.com'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(weeblyHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(weeblyHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Weebly', () => {
      expect(weeblyHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return empty array for a url that does not parse', () => {
      expect(weeblyHandler.resolve('not a url', {})).toHaveLength(0)
    })

    it('should return default feed for blog root', () => {
      const value = 'https://example.weebly.com'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feed of every page the root links beside the default feed', () => {
      const value = 'https://example.weebly.com/'
      const content = `
        <ul>
          <li><a href="/">Home</a></li>
          <li><a href="/newsletter.html">Newsletter</a></li>
          <li><a href="/blog.html">Blog</a></li>
          <li><a href="https://example.weebly.com/sermons">Sermons</a></li>
          <li><a href="/newsletter.html">Newsletter</a></li>
        </ul>
      `
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
        {
          uri: 'https://example.weebly.com/newsletter/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
        {
          uri: 'https://example.weebly.com/sermons/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should skip a link to another host on the root', () => {
      const value = 'https://example.weebly.com/'
      const content = '<a href="https://example.com/newsletter.html">Newsletter</a>'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should fold a capitalised blog link onto the default feed', () => {
      const value = 'https://example.weebly.com/'
      const content = '<a href="/Blog.html">Blog</a>'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should skip a link to a file on the root', () => {
      const value = 'https://example.weebly.com/'
      const content = '<a href="/favicon.ico">Icon</a>'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should skip a link to a nested path on the root', () => {
      const value = 'https://example.weebly.com/'
      const content = '<a href="/blog/archives/10-2025">October 2025</a>'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return only the custom slug feed for named blog page', () => {
      const value = 'https://example.weebly.com/articles'
      const expected = [
        {
          uri: 'https://example.weebly.com/articles/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, {})).toEqual(expected)
    })

    const pageUrls: Array<string> = [
      'https://mysite.weebly.com/about.html',
      'https://mysite.weebly.com/about.php',
    ]

    it.each(pageUrls)(
      'should return the feed of the page without its extension for %s',
      (value) => {
        const expected = [
          {
            uri: 'https://mysite.weebly.com/about/feed',
            hint: { key: 'weebly:blog', label: 'Blog' },
          },
        ]

        expect(weeblyHandler.resolve(value, {})).toEqual(expected)
      },
    )

    it('should return the blog id feed for a numeric segment', () => {
      const value = 'https://example.weebly.com/1/feed'
      const expected = [
        {
          uri: 'https://example.weebly.com/1/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return default feed once for blog page', () => {
      const value = 'https://example.weebly.com/blog'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return default feed once for blog page with a capitalized blog segment', () => {
      const value = 'https://example.weebly.com/Blog'
      const expected = [
        {
          uri: 'https://example.weebly.com/blog/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the http scheme of the page', () => {
      const value = 'http://alice.weebly.com/5'
      const expected = [
        {
          uri: 'http://alice.weebly.com/5/feed',
          hint: { key: 'weebly:blog', label: 'Blog' },
        },
      ]

      expect(weeblyHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a blog id feed', () => {
      const value = 'https://example.weebly.com/1/feed'
      const expected: DiscoverUriHint = { key: 'weebly:blog', label: 'Blog' }

      expect(weeblyHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a blog id feed as itself', async () => {
      const value = 'https://example.weebly.com/1/feed'
      const hint: DiscoverUriHint = { key: 'weebly:blog', label: 'Blog' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [weeblyHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
