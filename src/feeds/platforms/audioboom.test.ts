import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { audioboomHandler } from './audioboom.js'

describe('audioboomHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://audioboom.com/channels/5071123'],
      [true, 'https://www.audioboom.com/channels/5071123'],
      [false, 'https://audioboom.com'],
      [false, 'https://example.com'],
      [true, 'https://audioboom.com/channels/5071123-front-page-tech'],
      [true, 'https://audioboom.com/channels/1'],
      [false, 'https://audioboom.com/channels/5071123abc'],
      [false, 'https://example.com/channels/5071123'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(audioboomHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(audioboomHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(audioboomHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the playlist feed for a playlist page', () => {
      const value = 'https://audioboom.com/playlists/12345-example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://audioboom.com/playlists/12345.rss',
          hint: { key: 'audioboom:playlist', label: 'Playlist' },
        },
      ]

      expect(audioboomHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return podcast feed for channel', () => {
      const value = 'https://audioboom.com/channels/5071123'
      const expected = [
        {
          uri: 'https://audioboom.com/channels/5071123.rss',
          hint: { key: 'audioboom:podcast', label: 'Podcast' },
        },
      ]

      expect(audioboomHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return podcast feed for channel with a capitalized channels segment', () => {
      const value = 'https://audioboom.com/Channels/5071123'
      const expected = [
        {
          uri: 'https://audioboom.com/channels/5071123.rss',
          hint: { key: 'audioboom:podcast', label: 'Podcast' },
        },
      ]

      expect(audioboomHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL regardless of subpath', () => {
      const value = 'https://audioboom.com/channels/5071123/some-episode'
      const expected = [
        {
          uri: 'https://audioboom.com/channels/5071123.rss',
          hint: { key: 'audioboom:podcast', label: 'Podcast' },
        },
      ]

      expect(audioboomHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://audioboom.com/'

      expect(audioboomHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return empty array for non-channel paths', () => {
      const value = 'https://audioboom.com/posts/12345'

      expect(audioboomHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a channel feed', () => {
      const value = 'https://audioboom.com/channels/5016155.rss'
      const expected: DiscoverUriHint = { key: 'audioboom:podcast', label: 'Podcast' }

      expect(audioboomHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a channel feed as itself', async () => {
      const value = 'https://audioboom.com/channels/5016155.rss'
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [audioboomHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: { key: 'audioboom:podcast', label: 'Podcast' },
        },
      ]

      expect(result).toEqual(expected)
    })
  })
})
