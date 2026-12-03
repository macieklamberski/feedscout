import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { DailymotionUrl } from './dailymotion.js'
import { dailymotionHandler, parseDailymotionUrl } from './dailymotion.js'

describe('parseDailymotionUrl', () => {
  const shortSegmentValues: Array<string> = [
    'https://www.dailymotion.com/us',
    'https://www.dailymotion.com/FR',
    'https://www.dailymotion.com/us/',
  ]

  it.each(shortSegmentValues)(
    'should return undefined for a segment shorter than a username %s',
    (value) => {
      expect(parseDailymotionUrl(value)).toBeUndefined()
    },
  )

  it('should return the user for a page under the user segment', () => {
    const expected: DailymotionUrl = { kind: 'user', username: 'france24' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/user/france24')).toEqual(expected)
  })

  it('should return the user for a user page', () => {
    const expected: DailymotionUrl = { kind: 'user', username: 'bfmtv' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/bfmtv')).toEqual(expected)
  })

  it('should return the user for the host without www', () => {
    const expected: DailymotionUrl = { kind: 'user', username: 'nasa' }

    expect(parseDailymotionUrl('https://dailymotion.com/nasa')).toEqual(expected)
  })

  it('should keep the username case', () => {
    const expected: DailymotionUrl = { kind: 'user', username: 'BFMTV' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/BFMTV')).toEqual(expected)
  })

  it('should return the playlist for a playlist page', () => {
    const expected: DailymotionUrl = { kind: 'playlist', playlistId: 'x7vjjm' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/playlist/x7vjjm')).toEqual(expected)
  })

  it('should return the playlist for a playlist page with a capitalized playlist segment', () => {
    const expected: DailymotionUrl = { kind: 'playlist', playlistId: 'x7vjjm' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/Playlist/x7vjjm')).toEqual(expected)
  })

  it('should keep the title tail of a playlist id', () => {
    const value = 'https://www.dailymotion.com/playlist/X7VJJM_BFM-Story_bfm-story'
    const expected: DailymotionUrl = { kind: 'playlist', playlistId: 'X7VJJM_BFM-Story_bfm-story' }

    expect(parseDailymotionUrl(value)).toEqual(expected)
  })

  it('should return a one-character playlist id whole', () => {
    const expected: DailymotionUrl = { kind: 'playlist', playlistId: 'x' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/playlist/x')).toEqual(expected)
  })

  it('should return undefined for a playlist id with a dot', () => {
    expect(parseDailymotionUrl('https://www.dailymotion.com/playlist/xdf7sa.old')).toBeUndefined()
  })

  it('should return the channel for a channel page', () => {
    const expected: DailymotionUrl = { kind: 'channel', channel: 'news' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/channel/news')).toEqual(expected)
  })

  it('should return the channel for a channel page with a capitalized channel segment', () => {
    const expected: DailymotionUrl = { kind: 'channel', channel: 'news' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/Channel/news')).toEqual(expected)
  })

  it('should return a one-character channel whole', () => {
    const expected: DailymotionUrl = { kind: 'channel', channel: 'a' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/channel/a')).toEqual(expected)
  })

  it('should return undefined for a channel with a dot', () => {
    expect(parseDailymotionUrl('https://www.dailymotion.com/channel/news.tv')).toBeUndefined()
  })

  it('should return the query for a search page', () => {
    const expected: DailymotionUrl = { kind: 'search', query: 'cats' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/search/cats')).toEqual(expected)
  })

  it('should return the query for a search page with a capitalized search segment', () => {
    const expected: DailymotionUrl = { kind: 'search', query: 'cats' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/Search/cats')).toEqual(expected)
  })

  it('should return the user for a user page with a trailing slash', () => {
    const expected: DailymotionUrl = { kind: 'user', username: 'bfmtv' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/bfmtv/')).toEqual(expected)
  })

  it('should return undefined for a video page', () => {
    expect(parseDailymotionUrl('https://www.dailymotion.com/video/x8abc12')).toBeUndefined()
  })

  it('should return the trending page for the homepage', () => {
    const expected: DailymotionUrl = { kind: 'trending' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/')).toEqual(expected)
  })

  it('should return the trending page', () => {
    const expected: DailymotionUrl = { kind: 'trending' }

    expect(parseDailymotionUrl('https://www.dailymotion.com/Trending/')).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parseDailymotionUrl('https://example.com/bfmtv')).toBeUndefined()
  })

  it('should return undefined for an invalid URL', () => {
    expect(parseDailymotionUrl('not-a-url')).toBeUndefined()
  })
})

describe('dailymotionHandler', () => {
  describe('match', () => {
    it('should match Dailymotion URLs', () => {
      expect(dailymotionHandler.match('https://www.dailymotion.com/bfmtv')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(dailymotionHandler.match('https://example.com/dailymotion')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a search query as the page writes it', async () => {
      const value = 'https://www.dailymotion.com/search/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.dailymotion.com/rss/search/c+plus',
        hint: { key: 'dailymotion:search', label: 'Search' },
      }
      const [feed] = await dailymotionHandler.resolve(value)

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

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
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

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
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

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
    })

    it('should return trending feed for homepage', () => {
      const value = 'https://www.dailymotion.com/'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
    })

    it('should return trending feed for /trending', () => {
      const value = 'https://www.dailymotion.com/trending'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
    })

    it('should return trending feed for /trending with a capitalized trending segment', () => {
      const value = 'https://www.dailymotion.com/Trending'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
    })

    it('should return trending feed for /trending with trailing slash', () => {
      const value = 'https://www.dailymotion.com/trending/'
      const expected = [
        {
          uri: 'https://www.dailymotion.com/rss/trending',
          hint: { key: 'dailymotion:trending', label: 'Trending' },
        },
      ]

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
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

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
    })

    it('should return no feeds for a video page', () => {
      const value = 'https://www.dailymotion.com/video/x8abc12'
      const expected: Array<DiscoverUriEntry> = []

      expect(dailymotionHandler.resolve(value)).toEqual(expected)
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
