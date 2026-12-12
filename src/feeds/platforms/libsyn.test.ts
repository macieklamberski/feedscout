import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { libsynHandler } from './libsyn.js'

describe('libsynHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.libsyn.com'],
      [false, 'https://feeds.libsyn.com/about'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(libsynHandler.match(url, {})).toBe(expected)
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
