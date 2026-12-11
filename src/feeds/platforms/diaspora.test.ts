import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { diasporaHandler, isDiasporaHtml } from './diaspora.js'

const diasporaHtml = '<script>Diaspora.Page = new Diaspora.Pages.Profile();</script>'
const otherHtml = `
  <meta
    property="og:site_name"
    content="diaspora* social network"
  >
`

describe('isDiasporaHtml', () => {
  it('should return true for the Diaspora.Page global', () => {
    expect(isDiasporaHtml(diasporaHtml)).toBe(true)
  })

  it('should return false for the site name alone', () => {
    expect(isDiasporaHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isDiasporaHtml('')).toBe(false)
  })
})

describe('diasporaHandler', () => {
  describe('match', () => {
    it('should match a profile path', () => {
      expect(diasporaHandler.match('https://example.org/u/alice', { content: diasporaHtml })).toBe(
        true,
      )
    })

    it('should match a profile path with a capitalized u segment', () => {
      expect(diasporaHandler.match('https://example.org/U/alice', { content: diasporaHtml })).toBe(
        true,
      )
    })

    it('should match the feed and legacy profile paths', () => {
      const isFeedPathMatch = diasporaHandler.match('https://example.org/public/alice', {
        content: diasporaHtml,
      })
      const isLegacyPathMatch = diasporaHandler.match('https://example.org/people/alice', {
        content: diasporaHtml,
      })

      expect(isFeedPathMatch).toBe(true)
      expect(isLegacyPathMatch).toBe(true)
    })

    it('should not match without content', () => {
      expect(diasporaHandler.match('https://example.org/u/alice', {})).toBe(false)
    })

    it('should not match the pod root', () => {
      expect(diasporaHandler.match('https://example.org/', { content: diasporaHtml })).toBe(false)
    })

    it('should not match other paths', () => {
      expect(diasporaHandler.match('https://example.org/stream', { content: diasporaHtml })).toBe(
        false,
      )
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://example.com/u/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/public/c+plus.atom',
        hint: { key: 'diaspora:posts', label: 'Posts' },
      }
      const [feed] = await diasporaHandler.resolve(value, {})

      expect(feed).toEqual(expected)
    })

    it('should return the public feed for a profile path', () => {
      const value = 'https://example.org/u/alice'
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the public feed for a feed path', () => {
      const value = 'https://example.org/public/alice'
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the public feed for a feed URL', () => {
      const value = 'https://example.org/public/alice.atom'
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the public feed for a feed path with a profile format', () => {
      const value = 'https://example.org/public/alice.json'
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the public feed for a feed path with any format extension', () => {
      const value = 'https://example.org/public/alice.xml'
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should read a profile path segment whole', () => {
      const value = 'https://example.org/u/alice.atom'
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the public feed by username for a people path', () => {
      const value = 'https://example.org/people/a6d160218ed02ee7'
      const content = `${diasporaHtml}<script>{"diaspora_id":"alice@example.org"}</script>`
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the public feed by username for a people path with a capitalized people segment', () => {
      const value = 'https://example.org/People/a6d160218ed02ee7'
      const content = `${diasporaHtml}<script>{"diaspora_id":"alice@example.org"}</script>`
      const expected = [
        {
          uri: 'https://example.org/public/alice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should fall back to the guid for a people path without a diaspora ID', () => {
      const value = 'https://example.org/people/a6d160218ed02ee7'
      const expected = [
        {
          uri: 'https://example.org/public/a6d160218ed02ee7.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, { content: diasporaHtml })).toEqual(expected)
    })

    it('should return an empty array for the pod root', () => {
      expect(diasporaHandler.resolve('https://example.org/', {})).toHaveLength(0)
    })

    it('should return an empty array for a url that does not parse', () => {
      const value = 'http://['

      expect(diasporaHandler.resolve(value, { content: diasporaHtml })).toHaveLength(0)
    })

    it('should escape a slash in the username of a people path', () => {
      const value = 'https://example.org/people/a6d160218ed02ee7'
      const content = `${diasporaHtml}<script>{"diaspora_id":"../alice@example.org"}</script>`
      const expected = [
        {
          uri: 'https://example.org/public/..%2Falice.atom',
          hint: { key: 'diaspora:posts', label: 'Posts' },
        },
      ]

      expect(diasporaHandler.resolve(value, { content })).toEqual(expected)
    })
  })
})
