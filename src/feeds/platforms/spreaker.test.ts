import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { spreakerHandler } from './spreaker.js'

describe('spreakerHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.spreaker.com/podcast/spreaker-live-show--1433865'],
      [false, 'https://spreaker.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(spreakerHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Spreaker', () => {
      expect(spreakerHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return feed URL for podcast', () => {
      const value = 'https://www.spreaker.com/podcast/spreaker-live-show--1433865'
      const expected = [
        {
          uri: 'https://www.spreaker.com/show/1433865/episodes/feed',
          hint: { key: 'spreaker:podcast', label: 'Podcast' },
        },
      ]

      expect(spreakerHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a show feed', () => {
      const value = 'https://www.spreaker.com/show/12345/episodes/feed'
      const expected: DiscoverUriHint = { key: 'spreaker:podcast', label: 'Podcast' }

      expect(spreakerHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('as a feed URL input', () => {
    it('should return a show feed as given', async () => {
      const value = 'https://www.spreaker.com/show/12345/episodes/feed'
      const hint: DiscoverUriHint = { key: 'spreaker:podcast', label: 'Podcast' }
      const options = {
        ...defaultPlatformOptions,
        handlers: [spreakerHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
