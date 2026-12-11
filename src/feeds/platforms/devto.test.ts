import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { devtoHandler } from './devto.js'

describe('devtoHandler', () => {
  describe('match', () => {
    it('should return true for a dev.to URL', () => {
      expect(devtoHandler.match('https://dev.to/thepracticaldev', {})).toBe(true)
    })

    it('should return false for another host', () => {
      expect(devtoHandler.match('https://example.com/thepracticaldev', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a tag as the page writes it', async () => {
      const value = 'https://dev.to/t/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://dev.to/feed/tag/c+plus',
        hint: { key: 'devto:tag', label: 'Tag' },
      }
      const [feed] = await devtoHandler.resolve(value, {})

      expect(feed).toEqual(expected)
    })

    it('should return RSS feed URL for user profile', () => {
      const value = 'https://dev.to/thepracticaldev'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://dev.to/feed/thepracticaldev',
          hint: { key: 'devto:posts', label: 'Posts' },
        },
        {
          uri: 'https://dev.to/feed',
          hint: { key: 'devto:community', label: 'Community' },
        },
        {
          uri: 'https://dev.to/feed/latest',
          hint: { key: 'devto:latest', label: 'Latest' },
        },
      ]

      expect(devtoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for tag page', () => {
      const value = 'https://dev.to/t/javascript'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://dev.to/feed/tag/javascript',
          hint: { key: 'devto:tag', label: 'Tag' },
        },
        {
          uri: 'https://dev.to/feed',
          hint: { key: 'devto:community', label: 'Community' },
        },
        {
          uri: 'https://dev.to/feed/latest',
          hint: { key: 'devto:latest', label: 'Latest' },
        },
      ]

      expect(devtoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return community feed for homepage', () => {
      const value = 'https://dev.to/'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://dev.to/feed', hint: { key: 'devto:community', label: 'Community' } },
        {
          uri: 'https://dev.to/feed/latest',
          hint: { key: 'devto:latest', label: 'Latest' },
        },
      ]

      expect(devtoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return latest feed for /latest', () => {
      const value = 'https://dev.to/latest'
      const expected = [
        { uri: 'https://dev.to/feed/latest', hint: { key: 'devto:latest', label: 'Latest' } },
        { uri: 'https://dev.to/feed', hint: { key: 'devto:community', label: 'Community' } },
      ]

      expect(devtoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return latest feed for /latest with a capitalized latest segment', () => {
      const value = 'https://dev.to/Latest'
      const expected = [
        { uri: 'https://dev.to/feed/latest', hint: { key: 'devto:latest', label: 'Latest' } },
        { uri: 'https://dev.to/feed', hint: { key: 'devto:community', label: 'Community' } },
      ]

      expect(devtoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return latest feed for /latest with trailing slash', () => {
      const value = 'https://dev.to/latest/'
      const expected = [
        { uri: 'https://dev.to/feed/latest', hint: { key: 'devto:latest', label: 'Latest' } },
        { uri: 'https://dev.to/feed', hint: { key: 'devto:community', label: 'Community' } },
      ]

      expect(devtoHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the community hint for the community feed at rss', () => {
      const value = 'https://dev.to/rss'
      const expected: DiscoverUriHint = { key: 'devto:community', label: 'Community' }

      expect(devtoHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a tag feed as itself', async () => {
      const value = 'https://dev.to/feed/tag/log4j2'
      const options = {
        ...defaultPlatformOptions,
        handlers: [devtoHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://dev.to/feed/tag/log4j2', hint: { key: 'devto:tag', label: 'Tag' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
