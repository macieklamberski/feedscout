import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { audioboomHandler } from './audioboom.js'

describe('audioboomHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://audioboom.com/channels/5071123'],
      [false, 'https://audioboom.com/channels/5071123abc'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(audioboomHandler.match(url, {})).toBe(expected)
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
