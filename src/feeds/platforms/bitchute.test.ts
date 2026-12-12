import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { bitchuteHandler } from './bitchute.js'

describe('bitchuteHandler', () => {
  describe('match', () => {
    it('should match a channel URL', () => {
      expect(bitchuteHandler.match('https://www.bitchute.com/channel/example/', {})).toBe(true)
    })

    it('should not match URLs that name no channel', () => {
      expect(bitchuteHandler.match('https://www.bitchute.com/video/abc123/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the channel feed', () => {
      const value = 'https://www.bitchute.com/channel/example/'
      const expected = [
        {
          uri: 'https://api.bitchute.com/feeds/rss/channel/example/',
          hint: { key: 'bitchute:channel', label: 'Channel' },
        },
      ]

      expect(bitchuteHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a channel as the page writes it', () => {
      const value = 'https://www.bitchute.com/channel/c+plus/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.bitchute.com/feeds/rss/channel/c+plus/',
          hint: { key: 'bitchute:channel', label: 'Channel' },
        },
      ]

      expect(bitchuteHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return an empty array when the URL names no channel', () => {
      expect(bitchuteHandler.resolve('https://www.bitchute.com/video/abc123/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the channel hint for a channel feed on old.bitchute.com', () => {
      const value = 'https://old.bitchute.com/feeds/rss/channel/alicechannel/'
      const expected: DiscoverUriHint = { key: 'bitchute:channel', label: 'Channel' }

      expect(bitchuteHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a channel feed on old.bitchute.com as itself', async () => {
      const value = 'https://old.bitchute.com/feeds/rss/channel/alicechannel/'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'bitchute:channel', label: 'Channel' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [bitchuteHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
