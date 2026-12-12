import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { acastHandler } from './acast.js'

describe('acastHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://shows.acast.com/my-dad-wrote-a-porno'],
      [false, 'https://acast.com/show'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(acastHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(acastHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return podcast feed for show', () => {
      const value = 'https://shows.acast.com/my-dad-wrote-a-porno'
      const expected = [
        {
          uri: 'https://feeds.acast.com/public/shows/my-dad-wrote-a-porno',
          hint: { key: 'acast:podcast', label: 'Podcast' },
        },
      ]

      expect(acastHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a slug as the page writes it', () => {
      const value = 'https://shows.acast.com/c+plus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://feeds.acast.com/public/shows/c+plus',
          hint: { key: 'acast:podcast', label: 'Podcast' },
        },
      ]

      expect(acastHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a show feed on the legacy feed host', () => {
      const value = 'http://rss.acast.com/bobseapodcast'
      const expected: DiscoverUriHint = { key: 'acast:podcast', label: 'Podcast' }

      expect(acastHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed as itself', async () => {
      const value = 'https://rss.acast.com/bobseapodcast'
      const options = {
        ...defaultPlatformOptions,
        handlers: [acastHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://rss.acast.com/bobseapodcast',
          hint: { key: 'acast:podcast', label: 'Podcast' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
