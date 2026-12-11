import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { libsynHandler } from './libsyn.js'

describe('libsynHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.libsyn.com'],
      [false, 'https://blog.example.libsyn.com'],
      [false, 'https://libsyn.com'],
      [false, 'https://www.libsyn.com'],
      [false, 'https://example.com'],
      [true, 'https://myshow.libsyn.com/'],
      [false, 'https://feeds.libsyn.com/about'],
      [false, 'https://sites.libsyn.com/about'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(libsynHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(libsynHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Libsyn', () => {
      expect(libsynHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return feed URL for podcast', () => {
      const value = 'https://alice.libsyn.com'
      const expected = [
        {
          uri: 'https://alice.libsyn.com/rss',
          hint: { key: 'libsyn:podcast', label: 'Podcast' },
        },
      ]

      expect(libsynHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL regardless of path', () => {
      const value = 'https://alice.libsyn.com/website'
      const expected = [
        {
          uri: 'https://alice.libsyn.com/rss',
          hint: { key: 'libsyn:podcast', label: 'Podcast' },
        },
      ]

      expect(libsynHandler.resolve(value, {})).toEqual(expected)
    })

    it('should preserve show ID for feeds.libsyn.com canonical URL', () => {
      const value = 'https://feeds.libsyn.com/113039/rss'
      const expected = [
        {
          uri: 'https://feeds.libsyn.com/113039/rss',
          hint: { key: 'libsyn:podcast', label: 'Podcast' },
        },
      ]

      expect(libsynHandler.resolve(value, {})).toEqual(expected)
    })

    it('should preserve show ID for feeds.libsyn.com without /rss suffix', () => {
      const value = 'https://feeds.libsyn.com/113039'
      const expected = [
        {
          uri: 'https://feeds.libsyn.com/113039/rss',
          hint: { key: 'libsyn:podcast', label: 'Podcast' },
        },
      ]

      expect(libsynHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for feeds.libsyn.com without numeric show ID', () => {
      const value = 'https://feeds.libsyn.com/something-non-numeric'

      expect(libsynHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return the show feed for a sites host page', () => {
      const value = 'https://sites.libsyn.com/12345/example-episode'
      const expected = [
        {
          uri: 'https://feeds.libsyn.com/12345/rss',
          hint: { key: 'libsyn:podcast', label: 'Podcast' },
        },
      ]

      expect(libsynHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feed under the page scheme for an http podcast page', () => {
      const value = 'http://alice.libsyn.com/website'
      const expected = [
        {
          uri: 'http://alice.libsyn.com/rss',
          hint: { key: 'libsyn:podcast', label: 'Podcast' },
        },
      ]

      expect(libsynHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a show feed without the feed path', () => {
      const value = 'https://feeds.libsyn.com/12345'
      const expected: DiscoverUriHint = { key: 'libsyn:podcast', label: 'Podcast' }

      expect(libsynHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a podcast feed on its own host as itself', async () => {
      const value = 'https://alice.libsyn.com/rss'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://alice.libsyn.com/rss', hint: { key: 'libsyn:podcast', label: 'Podcast' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [libsynHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
