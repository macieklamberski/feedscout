import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { arenaHandler } from './arena.js'

describe('arenaHandler', () => {
  describe('match', () => {
    it('should match an Are.na profile URL', () => {
      expect(arenaHandler.match('https://are.na/bob-jones', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(arenaHandler.match('https://example.com', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed URL for user profile', () => {
      const value = 'https://www.are.na/alice-smith'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.are.na/alice-smith/feed/rss',
          hint: { key: 'arena:profile', label: 'Profile' },
        },
        {
          uri: 'https://www.are.na/editorial/feed/rss',
          hint: { key: 'arena:editorial', label: 'Editorial' },
        },
      ]

      expect(arenaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for channel', () => {
      const value = 'https://www.are.na/bob-jones/good-sign-offs'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.are.na/bob-jones/good-sign-offs/feed/rss',
          hint: { key: 'arena:channel', label: 'Channel' },
        },
        {
          uri: 'https://www.are.na/editorial/feed/rss',
          hint: { key: 'arena:editorial', label: 'Editorial' },
        },
      ]

      expect(arenaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a channel as the page writes it', async () => {
      const value = 'https://www.are.na/bob-jones/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.are.na/bob-jones/c+plus/feed/rss',
        hint: { key: 'arena:channel', label: 'Channel' },
      }
      const [channelFeed] = await arenaHandler.resolve(value, {})

      expect(channelFeed).toEqual(expected)
    })

    it('should return editorial feed for the editorial section', () => {
      const value = 'https://www.are.na/editorial'
      const expected = [
        {
          uri: 'https://www.are.na/editorial/feed/rss',
          hint: { key: 'arena:editorial', label: 'Editorial' },
        },
      ]

      expect(arenaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return editorial feed for the editorial section with a capitalized editorial segment', () => {
      const value = 'https://www.are.na/Editorial'
      const expected = [
        {
          uri: 'https://www.are.na/editorial/feed/rss',
          hint: { key: 'arena:editorial', label: 'Editorial' },
        },
      ]

      expect(arenaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return editorial feed for an editorial article', () => {
      const value = 'https://www.are.na/editorial/learning-to-float'
      const expected = [
        {
          uri: 'https://www.are.na/editorial/feed/rss',
          hint: { key: 'arena:editorial', label: 'Editorial' },
        },
      ]

      expect(arenaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return no feeds for the homepage', () => {
      const value = 'https://www.are.na/'
      const expected: Array<DiscoverUriEntry> = []

      expect(arenaHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the profile key for a profile feed', () => {
      const value = 'https://www.are.na/alice/feed/rss'
      const expected: DiscoverUriHint = { key: 'arena:profile', label: 'Profile' }

      expect(arenaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a profile feed as itself', async () => {
      const value = 'https://www.are.na/alice/feed/rss'
      const hint: DiscoverUriHint = { key: 'arena:profile', label: 'Profile' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [arenaHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
