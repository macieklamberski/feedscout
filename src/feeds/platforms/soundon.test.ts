import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { soundonHandler } from './soundon.js'

describe('soundonHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://player.soundon.fm/p/0f4d2c1e-8a3b-4c5d-9e6f-7a8b9c0d1e2f'],
      [false, 'https://www.soundon.fm/p/0f4d2c1e-8a3b-4c5d-9e6f-7a8b9c0d1e2f'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(soundonHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside SoundOn', () => {
      expect(soundonHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return feed URL for podcast page', () => {
      const value = 'https://player.soundon.fm/p/0f4d2c1e-8a3b-4c5d-9e6f-7a8b9c0d1e2f'
      const expected = [
        {
          uri: 'https://feeds.soundon.fm/podcasts/0f4d2c1e-8a3b-4c5d-9e6f-7a8b9c0d1e2f.xml',
          hint: { key: 'soundon:podcast', label: 'Podcast' },
        },
      ]

      expect(soundonHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed', () => {
      const value = 'https://feeds.soundon.fm/podcasts/b6b84ca9-41ab-4b90-bd86-777ce7fcac02.xml'
      const expected: DiscoverUriHint = { key: 'soundon:podcast', label: 'Podcast' }

      expect(soundonHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('discoverUrisFromPlatform', () => {
    it('should return the podcast feed as itself', async () => {
      const value = 'https://feeds.soundon.fm/podcasts/b6b84ca9-41ab-4b90-bd86-777ce7fcac02.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [soundonHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: { key: 'soundon:podcast', label: 'Podcast' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
