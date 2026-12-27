import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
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
  const channelHtml = '<link rel="canonical" href="https://odysee.com/@alice:f"/>'

  describe('match', () => {
    it('should match a channel with its claim ID', () => {
      expect(odyseeHandler.match('https://odysee.com/@alice:f')).toBe(true)
    })

    it('should not match a channel without its claim ID', () => {
      expect(odyseeHandler.match('https://odysee.com/@alice')).toBe(false)
    })

    it('should match a channel whose canonical link names its claim ID', () => {
      expect(odyseeHandler.match('https://odysee.com/@alice', { content: channelHtml })).toBe(true)
    })

    it('should not match a name no channel holds', () => {
      const value = 'https://odysee.com/@alice'
      const content = '<link rel="canonical" href="https://odysee.com"/>'

      expect(odyseeHandler.match(value, { content })).toBe(false)
    })

    it('should not match a page whose canonical link names another channel', () => {
      expect(odyseeHandler.match('https://odysee.com/@bob', { content: channelHtml })).toBe(false)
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

      expect(odyseeHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a channel name as the page writes it', async () => {
      const value = 'https://odysee.com/@alice+bob:3f'
      const expected: DiscoverUriEntry = {
        uri: 'https://odysee.com/$/rss/@alice+bob:3f',
        hint: { key: 'odysee:videos', label: 'Videos' },
      }
      const [videosFeed] = await odyseeHandler.resolve(value)

      expect(videosFeed).toEqual(expected)
    })

    it('should take the claim ID and the name from the canonical link', () => {
      const value = 'https://odysee.com/@Alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://odysee.com/$/rss/@alice:f',
          hint: { key: 'odysee:videos', label: 'Videos' },
        },
      ]

      expect(odyseeHandler.resolve(value, { content: channelHtml })).toEqual(expected)
    })

    it('should return empty array for channel without claim ID', () => {
      const value = 'https://odysee.com/@alice'

      expect(odyseeHandler.resolve(value)).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the videos hint for a feed with the claim ID as a path segment', () => {
      const value = 'https://odysee.com/$/rss/@lbry/3fda836a92faaceedfe398225fb9b2ee2ed1f01a'
      const expected: DiscoverUriHint = { key: 'odysee:videos', label: 'Videos' }

      expect(odyseeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
