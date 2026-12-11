import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { vimeoHandler } from './vimeo.js'

describe('vimeoHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://vimeo.com/alice'],
      [false, 'https://example.org/user'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(vimeoHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Vimeo', () => {
      expect(vimeoHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return videos feed for user page', () => {
      const value = 'https://vimeo.com/alice'
      const expected = [
        {
          uri: 'https://vimeo.com/alice/videos/rss',
          hint: { key: 'vimeo:videos', label: 'Videos' },
        },
      ]

      expect(vimeoHandler.resolve(value)).toEqual(expected)
    })

    it('should return likes and videos feeds for likes page', () => {
      const value = 'https://vimeo.com/alice/likes'
      const expected = [
        {
          uri: 'https://vimeo.com/alice/likes/rss',
          hint: { key: 'vimeo:likes', label: 'Likes' },
        },
        {
          uri: 'https://vimeo.com/alice/videos/rss',
          hint: { key: 'vimeo:videos', label: 'Videos' },
        },
      ]

      expect(vimeoHandler.resolve(value)).toEqual(expected)
    })

    it('should return channel feed for channel page', () => {
      const value = 'https://vimeo.com/channels/staffpicks'
      const expected = [
        {
          uri: 'https://vimeo.com/channels/staffpicks/videos/rss',
          hint: { key: 'vimeo:channel', label: 'Channel' },
        },
      ]

      expect(vimeoHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a channel as the page writes it', async () => {
      const value = 'https://vimeo.com/channels/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://vimeo.com/channels/c+plus/videos/rss',
        hint: { key: 'vimeo:channel', label: 'Channel' },
      }
      const [channelFeed] = await vimeoHandler.resolve(value)

      expect(channelFeed).toEqual(expected)
    })

    it('should return group feed for group page', () => {
      const value = 'https://vimeo.com/groups/animation'
      const expected = [
        {
          uri: 'https://vimeo.com/groups/animation/videos/rss',
          hint: { key: 'vimeo:group', label: 'Group' },
        },
      ]

      expect(vimeoHandler.resolve(value)).toEqual(expected)
    })

    it('should return group feed for group subpage', () => {
      const value = 'https://vimeo.com/groups/animation/videos'
      const expected = [
        {
          uri: 'https://vimeo.com/groups/animation/videos/rss',
          hint: { key: 'vimeo:group', label: 'Group' },
        },
      ]

      expect(vimeoHandler.resolve(value)).toEqual(expected)
    })

    it('should return album feed for /album/{id}', () => {
      const value = 'https://vimeo.com/album/12345'
      const expected = [
        {
          uri: 'https://vimeo.com/album/12345/rss',
          hint: { key: 'vimeo:album', label: 'Album' },
        },
      ]

      expect(vimeoHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for non-numeric album id', () => {
      const value = 'https://vimeo.com/album/not-a-number'

      expect(vimeoHandler.resolve(value)).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the videos hint for a user all videos feed', () => {
      const value = 'https://vimeo.com/user12345/videos/all/rss'
      const expected: DiscoverUriHint = { key: 'vimeo:videos', label: 'Videos' }

      expect(vimeoHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a user all videos feed as itself', async () => {
      const value = 'https://vimeo.com/user12345/videos/all/rss'
      const hint: DiscoverUriHint = { key: 'vimeo:videos', label: 'Videos' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [vimeoHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
