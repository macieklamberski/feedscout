import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { jellypodHandler } from './jellypod.js'

describe('jellypodHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [false, 'https://jellypod.com/'],
      [false, 'https://www.jellypod.com/'],
      [false, 'https://www.alice-podcast.jellypod.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(jellypodHandler.match(url, {})).toBe(expected)
    })

    it('should return true for a show subdomain', () => {
      expect(jellypodHandler.match('https://alice-podcast.jellypod.com/', {})).toBe(true)
    })

    it('should return false for another host', () => {
      expect(jellypodHandler.match('https://example.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(jellypodHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the podcast feed for a show', () => {
      const value =
        'https://alice-podcast.jellypod.com/episodes/0b6f2c1e-4d3a-4f5b-9c8d-7e6f5a4b3c2d'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice-podcast.jellypod.com/rss',
          hint: { key: 'jellypod:podcast', label: 'Podcast' },
        },
      ]

      expect(jellypodHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feed under the page scheme for an http show page', () => {
      const value = 'http://alice-podcast.jellypod.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice-podcast.jellypod.com/rss',
          hint: { key: 'jellypod:podcast', label: 'Podcast' },
        },
      ]

      expect(jellypodHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a show feed', () => {
      const value = 'https://alice-podcast.jellypod.com/rss'
      const expected: DiscoverUriHint = { key: 'jellypod:podcast', label: 'Podcast' }

      expect(jellypodHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a show feed as itself', async () => {
      const value = 'https://alice-podcast.jellypod.com/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [jellypodHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice-podcast.jellypod.com/rss',
          hint: { key: 'jellypod:podcast', label: 'Podcast' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
