import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isWixHtml, wixHandler } from './wix.js'

const wixHtml = '<meta name="generator" content="Wix.com Website Builder"/>'
const otherHtml = '<meta name="generator" content="Squarespace">'

describe('isWixHtml', () => {
  it('should return true for the Wix generator meta tag', () => {
    expect(isWixHtml(wixHtml)).toBe(true)
  })

  it('should return true for the Wix asset host', () => {
    const value = '<script src="https://static.parastorage.com/services/app.js"></script>'

    expect(isWixHtml(value)).toBe(true)
  })

  it('should return false for a link to the Wix asset host', () => {
    const value = '<a href="https://static.parastorage.com/services/app.js">app</a>'

    expect(isWixHtml(value)).toBe(false)
  })

  it('should return false for another generator', () => {
    expect(isWixHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isWixHtml('')).toBe(false)
  })
})

describe('wixHandler', () => {
  describe('match', () => {
    it('should match a Wix page', () => {
      expect(wixHandler.match('https://example.com/post/a-post', { content: wixHtml })).toBe(true)
    })

    it('should match a page by the request id header', () => {
      const value = 'https://example.com/'
      const headers = new Headers({ 'x-wix-request-id': '1790000000.123' })

      expect(wixHandler.match(value, { content: '<html></html>', headers })).toBe(true)
    })

    it('should not match without content', () => {
      expect(wixHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should not match another platform', () => {
      expect(wixHandler.match('https://example.com/', { content: otherHtml })).toBe(false)
    })

    it('should not match a URL that does not parse', () => {
      expect(wixHandler.match('not-a-url', { content: wixHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(wixHandler.resolve('not-a-url', {})).toHaveLength(0)
    })

    it('should return the blog feed at the site root', () => {
      const value = 'https://example.com/post/a-post'
      const expected = [
        { uri: 'https://example.com/blog-feed.xml', hint: { key: 'wix:blog', label: 'Blog' } },
      ]

      expect(wixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the blog feed at the root of a wixsite.com host', () => {
      const value = 'https://alice.wixsite.com/'
      const expected = [
        {
          uri: 'https://alice.wixsite.com/blog-feed.xml',
          hint: { key: 'wix:blog', label: 'Blog' },
        },
      ]

      expect(wixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the blog feed under the site path of a free site', () => {
      const value = 'https://account.wixsite.com/mysite/post/hello'
      const expected = [
        {
          uri: 'https://account.wixsite.com/mysite/blog-feed.xml',
          hint: { key: 'wix:blog', label: 'Blog' },
        },
      ]

      expect(wixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a free site path as the page writes it', async () => {
      const value = 'https://account.wixsite.com/c+plus/post/hello'
      const expected: DiscoverUriEntry = {
        uri: 'https://account.wixsite.com/c+plus/blog-feed.xml',
        hint: { key: 'wix:blog', label: 'Blog' },
      }
      const [blogFeed] = await wixHandler.resolve(value, {})

      expect(blogFeed).toEqual(expected)
    })

    it('should return the blog feed under the site path of a Wix Studio free site', () => {
      const value = 'https://account.wixstudio.com/mysite/post/hello'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://account.wixstudio.com/mysite/blog-feed.xml',
          hint: { key: 'wix:blog', label: 'Blog' },
        },
      ]

      expect(wixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the http scheme of a free site opened over http', () => {
      const value = 'http://account.wixsite.com/mysite/post/hello'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://account.wixsite.com/mysite/blog-feed.xml',
          hint: { key: 'wix:blog', label: 'Blog' },
        },
      ]

      expect(wixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the http scheme of a site on its own domain', () => {
      const value = 'http://www.example.com/post/a-post'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'http://www.example.com/blog-feed.xml', hint: { key: 'wix:blog', label: 'Blog' } },
      ]

      expect(wixHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for the blog feed under a language path', () => {
      const value = 'https://alice.wixsite.com/mysite/de/blog-feed.xml'
      const expected: DiscoverUriHint = {
        key: 'wix:blog',
        label: 'Blog',
      }

      expect(wixHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a blog feed under a language path as itself', async () => {
      const value = 'https://alice.wixsite.com/mysite/de/blog-feed.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [wixHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'wix:blog',
            label: 'Blog',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
