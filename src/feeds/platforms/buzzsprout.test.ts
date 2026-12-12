import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { buzzsproutHandler } from './buzzsprout.js'

describe('buzzsproutHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.buzzsprout.com/1765577'],
      [false, 'https://www.buzzsprout.com/features'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(buzzsproutHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(buzzsproutHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return feed URL for podcast', () => {
      const value = 'https://www.buzzsprout.com/1765577'
      const expected = [
        {
          uri: 'https://rss.buzzsprout.com/1765577.rss',
          hint: { key: 'buzzsprout:podcast', label: 'Podcast' },
        },
      ]

      expect(buzzsproutHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed on the feeds host', () => {
      const value = 'https://feeds.buzzsprout.com/12345.rss'
      const expected: DiscoverUriHint = { key: 'buzzsprout:podcast', label: 'Podcast' }

      expect(buzzsproutHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed as itself', async () => {
      const value = 'https://www.buzzsprout.com/12345.rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [buzzsproutHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.buzzsprout.com/12345.rss',
          hint: { key: 'buzzsprout:podcast', label: 'Podcast' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
