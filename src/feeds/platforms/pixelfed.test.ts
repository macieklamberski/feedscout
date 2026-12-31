import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { isPixelfedHeaders, isPixelfedHtml, pixelfedHandler } from './pixelfed.js'

const pixelfedHtml = '<html><head><meta name="generator" content="pixelfed"></head></html>'
const otherHtml = '<html><head><meta name="generator" content="WordPress"></head></html>'

describe('pixelfedHandler', () => {
  describe('isPixelfedHtml', () => {
    it('should return true for Pixelfed generator meta tag', () => {
      expect(isPixelfedHtml(pixelfedHtml)).toBe(true)
    })

    it('should be case-insensitive', () => {
      expect(isPixelfedHtml('<meta name="generator" content="Pixelfed">')).toBe(true)
      expect(isPixelfedHtml('<meta name="generator" content="PIXELFED">')).toBe(true)
    })

    it('should return true for Pixelfed application-name meta tag without generator', () => {
      expect(isPixelfedHtml('<meta name="application-name" content="Pixelfed">')).toBe(true)
    })

    it('should return false for non-Pixelfed generator', () => {
      expect(isPixelfedHtml(otherHtml)).toBe(false)
    })

    it('should return false for empty content', () => {
      expect(isPixelfedHtml('')).toBe(false)
    })
  })

  describe('isPixelfedHeaders', () => {
    it('should return true for the Pixelfed session cookie', () => {
      const value = new Headers({
        'set-cookie': 'XSRF-TOKEN=abc; path=/; secure, pxfs=def; path=/; secure; httponly',
      })

      expect(isPixelfedHeaders(value)).toBe(true)
    })

    it('should return false for the session cookie of another Laravel app', () => {
      const value = new Headers({
        'set-cookie': 'XSRF-TOKEN=abc; path=/; secure, laravel_session=def; path=/; httponly',
      })

      expect(isPixelfedHeaders(value)).toBe(false)
    })
  })

  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.com/alice'],
      [false, 'https://example.com/p/12345'],
    ]

    it.each(values)('should return %s for %s with Pixelfed content', (expected, url) => {
      expect(pixelfedHandler.match(url, { content: pixelfedHtml })).toBe(expected)
    })

    it('should match a profile at /@{user} by the session cookie alone', () => {
      const value = {
        content: '<html><head><title>Alice (@alice)</title></head></html>',
        headers: new Headers({ 'set-cookie': 'pxfs=abc; path=/; httponly' }),
      }

      expect(pixelfedHandler.match('https://example.com/@alice', value)).toBe(true)
    })

    it('should return false without content', () => {
      expect(pixelfedHandler.match('https://example.com/alice')).toBe(false)
    })

    it('should return false for non-Pixelfed content', () => {
      expect(pixelfedHandler.match('https://example.com/alice', { content: otherHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return atom feed for profile', () => {
      const value = 'https://example.com/alice'
      const expected = [
        {
          uri: 'https://example.com/users/alice.atom',
          hint: { key: 'pixelfed:posts', label: 'Posts' },
        },
      ]

      expect(pixelfedHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://example.com/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/users/c+plus.atom',
        hint: { key: 'pixelfed:posts', label: 'Posts' },
      }
      const [postsFeed] = await pixelfedHandler.resolve(value)

      expect(postsFeed).toEqual(expected)
    })

    it('should return empty array for non-profile paths', () => {
      expect(pixelfedHandler.resolve('https://example.com/p/12345')).toHaveLength(0)
    })
  })
})
