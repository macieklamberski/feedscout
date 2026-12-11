import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isOdooHeaders, odooHandler } from './odoo.js'

const odooHeaders = new Headers([
  ['set-cookie', 'frontend_lang=en_US; Expires=Mon, 04 Oct 2027 03:49:19 GMT; Path=/'],
  [
    'set-cookie',
    'session_id=33MXx6gjTT4lTRfjbDx9XUjot2huKnH6; Expires=Mon, 11 Oct 2027 03:49:19 GMT; HttpOnly; Path=/',
  ],
])
const sessionOnlyHeaders = new Headers({
  'set-cookie': 'session_id=7619cd5a8fbaad1972197c99b9109175bb692ca8; HttpOnly; Path=/',
})

describe('isOdooHeaders', () => {
  it('should return true for the language and session cookies', () => {
    expect(isOdooHeaders(odooHeaders)).toBe(true)
  })

  it('should return false for a session cookie alone', () => {
    expect(isOdooHeaders(sessionOnlyHeaders)).toBe(false)
  })

  it('should return false for a language cookie alone', () => {
    const value = new Headers({ 'set-cookie': 'frontend_lang=en_US; Path=/' })

    expect(isOdooHeaders(value)).toBe(false)
  })

  it('should return false without cookies', () => {
    expect(isOdooHeaders(new Headers())).toBe(false)
  })
})

describe('odooHandler', () => {
  describe('match', () => {
    it('should match an Odoo blog page', () => {
      expect(odooHandler.match('https://example.com/blog/news-1', { headers: odooHeaders })).toBe(
        true,
      )
    })

    it('should not match without headers', () => {
      expect(odooHandler.match('https://example.com/blog/news-1', {})).toBe(false)
    })

    it('should not match an Odoo page outside a blog', () => {
      expect(odooHandler.match('https://example.com/shop', { headers: odooHeaders })).toBe(false)
    })

    it('should not match a page outside a single blog', () => {
      expect(odooHandler.match('https://example.com/blog', { headers: odooHeaders })).toBe(false)

      const isMatch = odooHandler.match('https://example.com/blog/tag/audiocast-1', {
        headers: odooHeaders,
      })

      expect(isMatch).toBe(false)
      expect(odooHandler.match('https://example.com/blog/news', { headers: odooHeaders })).toBe(
        false,
      )
    })

    it('should not match under a prefix that names no language', () => {
      const isMatch = odooHandler.match('https://example.com/abcd/blog/news-1', {
        headers: odooHeaders,
      })

      expect(isMatch).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(odooHandler.resolve('not-a-url', {})).toHaveLength(0)
    })

    it('should return the blog feed for a post page', () => {
      const value = 'https://example.com/blog/news-1/ubuntu-touch-q-a-199-4013'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/blog/news-1/feed',
          hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
        },
      ]

      expect(odooHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the blog feed for a post page on Odoo 13 and earlier', async () => {
      const value = 'https://example.com/blog/news-1/post/a-post-12'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/blog/news-1/feed',
        hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
      }
      const [blogFeed] = await odooHandler.resolve(value, {})

      expect(blogFeed).toEqual(expected)
    })

    it('should return the blog feed for a tag page', async () => {
      const value = 'https://example.com/blog/news-1/tag/audiocast-1'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/blog/news-1/feed',
        hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
      }
      const [blogFeed] = await odooHandler.resolve(value, {})

      expect(blogFeed).toEqual(expected)
    })

    it('should keep the + of a blog as the page writes it', async () => {
      const value = 'https://example.com/blog/c+plus-1'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/blog/c+plus-1/feed',
        hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
      }
      const [blogFeed] = await odooHandler.resolve(value, {})

      expect(blogFeed).toEqual(expected)
    })

    it('should return the bare blog feed under a bare or a numeric region prefix', async () => {
      const [bareFeed] = await odooHandler.resolve('https://example.com/fr/blog/actualites-5', {})
      const [regionFeed] = await odooHandler.resolve(
        'https://example.com/es_419/blog/noticias-5',
        {},
      )

      expect(bareFeed).toEqual({
        uri: 'https://example.com/blog/actualites-5/feed',
        hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
      })
      expect(regionFeed).toEqual({
        uri: 'https://example.com/blog/noticias-5/feed',
        hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
      })
    })

    it('should return the bare blog feed for a page under a language prefix', () => {
      const value = 'https://example.com/fr_FR/blog/actualites-5'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/blog/actualites-5/feed',
          hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
        },
      ]

      expect(odooHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a feed under a language prefix', () => {
      const value = 'https://example.odoo.com/fr_FR/blog/actualites-5/feed'
      const expected: DiscoverUriHint = { key: 'odoo:blog', label: 'Blog', format: 'atom' }

      expect(odooHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a blog feed under a language prefix over http as itself', async () => {
      const value = 'http://example.odoo.com/en_GB/blog/news-2/feed'
      const options = {
        ...defaultPlatformOptions,
        handlers: [odooHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.odoo.com/en_GB/blog/news-2/feed',
          hint: { key: 'odoo:blog', label: 'Blog', format: 'atom' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
