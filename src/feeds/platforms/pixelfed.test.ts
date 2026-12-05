import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import type { PixelfedUrl } from './pixelfed.js'
import { isPixelfedHtml, parsePixelfedUrl, pixelfedHandler } from './pixelfed.js'

const pixelfedHtml = '<html><head><meta name="generator" content="pixelfed"></head></html>'
const otherHtml = '<html><head><meta name="generator" content="WordPress"></head></html>'

describe('parsePixelfedUrl', () => {
  it('should return the username for a profile page', () => {
    const expected: PixelfedUrl = { kind: 'user', username: 'alice' }

    expect(parsePixelfedUrl('https://example.com/alice')).toEqual(expected)
  })

  it('should return the username for a trailing slash', () => {
    const expected: PixelfedUrl = { kind: 'user', username: 'alice' }

    expect(parsePixelfedUrl('https://example.com/alice/')).toEqual(expected)
  })

  it('should return the username for a /users/{user} URL', () => {
    const expected: PixelfedUrl = { kind: 'user', username: 'alice' }

    expect(parsePixelfedUrl('https://example.com/users/alice')).toEqual(expected)
  })

  it('should return the username for a /users/{user} URL with a capitalized users segment', () => {
    const expected: PixelfedUrl = { kind: 'user', username: 'alice' }

    expect(parsePixelfedUrl('https://example.com/Users/alice')).toEqual(expected)
  })

  it('should return undefined for non-profile paths', () => {
    expect(parsePixelfedUrl('https://example.com/p/12345')).toBeUndefined()
    expect(parsePixelfedUrl('https://example.com/p/alice/123')).toBeUndefined()
  })

  it('should return the username with a dash', () => {
    const expected: PixelfedUrl = { kind: 'user', username: 'alice-x' }

    expect(parsePixelfedUrl('https://example.com/alice-x')).toEqual(expected)
  })

  it('should return the username with a dot', () => {
    const expected: PixelfedUrl = { kind: 'user', username: 'bob.photo' }

    expect(parsePixelfedUrl('https://example.com/bob.photo')).toEqual(expected)
  })

  it('should return undefined for the root', () => {
    expect(parsePixelfedUrl('https://example.com/')).toBeUndefined()
  })

  it('should return undefined for an invalid URL', () => {
    expect(parsePixelfedUrl('not-a-url')).toBeUndefined()
  })
})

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

  describe('match', () => {
    it('should return true for profile URL with Pixelfed content', () => {
      expect(pixelfedHandler.match('https://example.com/alice', pixelfedHtml)).toBe(true)
    })

    it('should return false without content', () => {
      expect(pixelfedHandler.match('https://example.com/alice')).toBe(false)
    })

    it('should return false for non-Pixelfed content', () => {
      expect(pixelfedHandler.match('https://example.com/alice', otherHtml)).toBe(false)
    })

    it('should return false for non-profile paths', () => {
      expect(pixelfedHandler.match('https://example.com/p/12345', pixelfedHtml)).toBe(false)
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
      expect(pixelfedHandler.resolve('https://example.com/p/12345')).toEqual([])
    })
  })
})
