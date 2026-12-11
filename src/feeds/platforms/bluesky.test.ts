import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { blueskyHandler } from './bluesky.js'

describe('blueskyHandler', () => {
  describe('match', () => {
    it('should match any Bluesky URL', () => {
      expect(blueskyHandler.match('https://bsky.app/profile/user.bsky.social', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(blueskyHandler.match('https://example.com/user', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return native RSS feed URL for profile', () => {
      const value = 'https://bsky.app/profile/user.bsky.social'
      const expected = [
        {
          uri: 'https://bsky.app/profile/user.bsky.social/rss',
          hint: { key: 'bluesky:posts', label: 'Posts' },
        },
      ]

      expect(blueskyHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a handle as the page writes it', () => {
      const value = 'https://bsky.app/profile/c+plus.example.com'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bsky.app/profile/c+plus.example.com/rss',
          hint: { key: 'bluesky:posts', label: 'Posts' },
        },
      ]

      expect(blueskyHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array when the URL names no profile', () => {
      expect(blueskyHandler.resolve('https://bsky.app/about', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts key for a feed on web-cdn.bsky.app', () => {
      const value = 'https://web-cdn.bsky.app/profile/did:plc:abcdefghijklmnopqrstuvwx/rss'
      const expected: DiscoverUriHint = { key: 'bluesky:posts', label: 'Posts' }

      expect(blueskyHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed on web-cdn.bsky.app as itself', async () => {
      const value = 'https://web-cdn.bsky.app/profile/did:plc:abcdefghijklmnopqrstuvwx/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [blueskyHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://web-cdn.bsky.app/profile/did:plc:abcdefghijklmnopqrstuvwx/rss',
          hint: { key: 'bluesky:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
