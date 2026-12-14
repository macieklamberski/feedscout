import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { transistorHandler } from './transistor.js'

describe('transistorHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice-podcast.transistor.fm'],
      [false, 'https://transistor.fm'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(transistorHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Transistor', () => {
      expect(transistorHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for podcast', () => {
      const value = 'https://alice-podcast.transistor.fm'
      const expected = [
        {
          uri: 'https://feeds.transistor.fm/alice-podcast',
          hint: { key: 'transistor:podcast', label: 'Podcast' },
        },
      ]

      expect(transistorHandler.resolve(value)).toEqual(expected)
    })

    it('should return the feed slug the show page links when it differs from the subdomain', () => {
      const value = 'https://alice.transistor.fm'
      const content = '<link rel="alternate" href="https://feeds.transistor.fm/alice-podcast">'
      const expected = [
        {
          uri: 'https://feeds.transistor.fm/alice-podcast',
          hint: { key: 'transistor:podcast', label: 'Podcast' },
        },
      ]

      expect(transistorHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the feed slug a protocol-relative feed link names', () => {
      const value = 'https://alice.transistor.fm'
      const content = '<link rel="alternate" href="//feeds.transistor.fm/alice-podcast">'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://feeds.transistor.fm/alice-podcast',
          hint: { key: 'transistor:podcast', label: 'Podcast' },
        },
      ]

      expect(transistorHandler.resolve(value, { content })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed', () => {
      const value = 'https://feeds.transistor.fm/bob-podcast'
      const expected: DiscoverUriHint = { key: 'transistor:podcast', label: 'Podcast' }

      expect(transistorHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a podcast feed as itself', async () => {
      const value = 'https://feeds.transistor.fm/bob-podcast'
      const hint: DiscoverUriHint = { key: 'transistor:podcast', label: 'Podcast' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [transistorHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
