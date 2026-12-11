import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { dailymotionHandler } from './dailymotion.js'

describe('dailymotionHandler', () => {
  describe('match', () => {
    it('should match Dailymotion URLs', () => {
      expect(dailymotionHandler.match('https://www.dailymotion.com/bfmtv', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(dailymotionHandler.match('https://example.com/dailymotion', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a search query as the page writes it', async () => {
      const value = 'https://www.dailymotion.com/search/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.dailymotion.com/rss/search/c+plus',
        hint: { key: 'dailymotion:search', label: 'Search' },
      }
      const [feed] = await dailymotionHandler.resolve(value, {})

      expect(feed).toEqual(expected)
    })

    it('should return RSS feed for user page', () => {
      const value = 'https://www.dailymotion.com/bfmtv'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.dailymotion.com/rss/bfmtv',
          hint: { key: 'dailymotion:videos', label: 'Videos' },
        },
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed for playlist page', () => {
      const value = 'https://www.dailymotion.com/playlist/x7vjjm'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.dailymotion.com/rss/playlist/x7vjjm',
          hint: { key: 'dailymotion:playlist', label: 'Playlist' },
        },
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed for channel page', () => {
      const value = 'https://www.dailymotion.com/channel/news'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.dailymotion.com/rss/channel/news',
          hint: { key: 'dailymotion:channel', label: 'Channel' },
        },
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for homepage', () => {
      const value = 'https://www.dailymotion.com/'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /trending', () => {
      const value = 'https://www.dailymotion.com/trending'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /trending with a capitalized trending segment', () => {
      const value = 'https://www.dailymotion.com/Trending'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /trending with trailing slash', () => {
      const value = 'https://www.dailymotion.com/trending/'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return search feed for /search/{query}', () => {
      const value = 'https://www.dailymotion.com/search/cats'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.dailymotion.com/rss/search/cats',
          hint: { key: 'dailymotion:search', label: 'Search' },
        },
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the trending feed for a video page', () => {
      const value = 'https://www.dailymotion.com/video/x8abc12'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the videos hint for a legacy user feed', () => {
      const value = 'https://www.dailymotion.com/rss/user/CarolNews'
      const expected: DiscoverUriHint = { key: 'dailymotion:videos', label: 'Videos' }

      expect(dailymotionHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a legacy user feed as itself', async () => {
      const value = 'https://www.dailymotion.com/rss/user/CarolNews'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'dailymotion:videos', label: 'Videos' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [dailymotionHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
