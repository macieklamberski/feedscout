import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { OdyseeUrl } from './odysee.js'
import { odyseeHandler, parseOdyseeUrl } from './odysee.js'

describe('parseOdyseeUrl', () => {
  it('should return the name and claim ID for a channel page', () => {
    const value = 'https://odysee.com/@alice:f'
    const expected: OdyseeUrl = { kind: 'channel', name: 'alice', claimId: 'f' }

    expect(parseOdyseeUrl(value)).toEqual(expected)
  })

  it('should return the name for a channel without claim ID', () => {
    const expected: OdyseeUrl = { kind: 'channel', name: 'alice' }

    expect(parseOdyseeUrl('https://odysee.com/@alice')).toEqual(expected)
  })

  it('should return undefined for a malformed encoded name', () => {
    expect(parseOdyseeUrl('https://odysee.com/@%E0%A4%A')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseOdyseeUrl('https://example.com/@alice:f')).toBeUndefined()
  })
})

describe('odyseeHandler', () => {
  describe('match', () => {
    it('should match a channel with its claim ID', () => {
      expect(odyseeHandler.match('https://odysee.com/@alice:f', {})).toBe(true)
    })

    it('should not match a channel without its claim ID', () => {
      expect(odyseeHandler.match('https://odysee.com/@alice', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed URL for channel', () => {
      const value = 'https://odysee.com/@alice:f'
      const expected = [
        {
          uri: 'https://odysee.com/$/rss/@alice:f',
          hint: { key: 'odysee:videos', label: 'Videos' },
        },
      ]

      expect(odyseeHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a channel name as the page writes it', async () => {
      const value = 'https://odysee.com/@alice+bob:3f'
      const expected: DiscoverUriEntry = {
        uri: 'https://odysee.com/$/rss/@alice+bob:3f',
        hint: { key: 'odysee:videos', label: 'Videos' },
      }
      const [videosFeed] = await odyseeHandler.resolve(value, {})

      expect(videosFeed).toEqual(expected)
    })

    it('should return empty array for channel without claim ID', () => {
      const value = 'https://odysee.com/@alice'

      expect(odyseeHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the videos hint for a feed with the claim ID as a path segment', () => {
      const value = 'https://odysee.com/$/rss/@lbry/3fda836a92faaceedfe398225fb9b2ee2ed1f01a'
      const expected: DiscoverUriHint = { key: 'odysee:videos', label: 'Videos' }

      expect(odyseeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    const hint: DiscoverUriHint = { key: 'odysee:videos', label: 'Videos' }

    it('should return a feed with the claim ID as a path segment as itself', async () => {
      const value = 'https://odysee.com/$/rss/@lbry/3fda836a92faaceedfe398225fb9b2ee2ed1f01a'
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [odyseeHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
