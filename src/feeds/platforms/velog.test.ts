import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { VelogUrl } from './velog.js'
import { parseVelogUrl, velogHandler } from './velog.js'

describe('parseVelogUrl', () => {
  it('should return the username for a profile page', () => {
    const expected: VelogUrl = { kind: 'user', username: 'alice' }

    expect(parseVelogUrl('https://velog.io/@alice')).toEqual(expected)
  })

  it('should return undefined for a malformed encoded username', () => {
    expect(parseVelogUrl('https://velog.io/@%E0%A4%A')).toBeUndefined()
  })

  it('should return the home page for the root', () => {
    const expected: VelogUrl = { kind: 'home' }

    expect(parseVelogUrl('https://velog.io/')).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parseVelogUrl('https://example.com/@alice')).toBeUndefined()
  })
})

describe('velogHandler', () => {
  describe('match', () => {
    it('should match a velog.io URL', () => {
      expect(velogHandler.match('https://velog.io', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(velogHandler.match('https://example.com', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    const trendingFeed: DiscoverUriEntry = {
      uri: 'https://v2.velog.io/rss',
      hint: { key: 'velog:trending', label: 'Trending' },
    }

    it('should return feed URL for user', () => {
      const value = 'https://velog.io/@alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://v2.velog.io/rss/alice',
          hint: { key: 'velog:posts', label: 'Posts' },
        },
        trendingFeed,
      ]

      expect(velogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://velog.io/@c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://v2.velog.io/rss/c+plus',
        hint: { key: 'velog:posts', label: 'Posts' },
      }
      const [postsFeed] = await velogHandler.resolve(value, {})

      expect(postsFeed).toEqual(expected)
    })

    it('should return trending feed for root path', () => {
      const value = 'https://velog.io/'
      const expected = [
        {
          uri: 'https://v2.velog.io/rss',
          hint: { key: 'velog:trending', label: 'Trending' },
        },
      ]

      expect(velogHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a user feed on the api host', () => {
      const value = 'https://api.velog.io/rss/alice'
      const expected: DiscoverUriHint = { key: 'velog:posts', label: 'Posts' }

      expect(velogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a user feed on the api host as itself', async () => {
      const value = 'https://api.velog.io/rss/alice'
      const hint: DiscoverUriHint = { key: 'velog:posts', label: 'Posts' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [velogHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
