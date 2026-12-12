import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { qiitaHandler } from './qiita.js'

describe('qiitaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://qiita.com/Qiita'],
      [false, 'https://qiita.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(qiitaHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    const popularFeed: DiscoverUriEntry = {
      uri: 'https://qiita.com/popular-items/feed',
      hint: { key: 'qiita:popular', label: 'Popular items' },
    }
    const zineFeeds: Array<DiscoverUriEntry> = [
      {
        uri: 'https://qiita.com/official-columns/feed/',
        hint: { key: 'qiita:zine', label: 'Qiita Zine', format: 'rss' },
      },
      {
        uri: 'https://qiita.com/official-columns/feed/atom/',
        hint: { key: 'qiita:zine', label: 'Qiita Zine', format: 'atom' },
      },
    ]

    it('should return feed URL for user', () => {
      const value = 'https://qiita.com/Qiita'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://qiita.com/Qiita/feed',
          hint: { key: 'qiita:posts', label: 'Posts' },
        },
        popularFeed,
        ...zineFeeds,
      ]

      expect(qiitaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a tag as the page writes it', async () => {
      const value = 'https://qiita.com/tags/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://qiita.com/tags/c+plus/feed',
        hint: { key: 'qiita:tag', label: 'Tag' },
      }
      const [tagFeed] = await qiitaHandler.resolve(value, {})

      expect(tagFeed).toEqual(expected)
    })

    it('should return feed URL for tag page', () => {
      const value = 'https://qiita.com/tags/javascript'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://qiita.com/tags/javascript/feed',
          hint: { key: 'qiita:tag', label: 'Tag' },
        },
        popularFeed,
        ...zineFeeds,
      ]

      expect(qiitaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for organization page', () => {
      const value = 'https://qiita.com/organizations/qiita-inc'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://qiita.com/organizations/qiita-inc/activities.atom',
          hint: { key: 'qiita:organization', label: 'Organization' },
        },
        popularFeed,
        ...zineFeeds,
      ]

      expect(qiitaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for popular items page', () => {
      const value = 'https://qiita.com/popular-items'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://qiita.com/popular-items/feed',
          hint: { key: 'qiita:popular', label: 'Popular items' },
        },
        ...zineFeeds,
      ]

      expect(qiitaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://qiita.com/'

      expect(qiitaHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return Qiita Zine feeds for /official-columns', () => {
      const value = 'https://qiita.com/official-columns'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://qiita.com/official-columns/feed/',
          hint: { key: 'qiita:zine', label: 'Qiita Zine', format: 'rss' },
        },
        {
          uri: 'https://qiita.com/official-columns/feed/atom/',
          hint: { key: 'qiita:zine', label: 'Qiita Zine', format: 'atom' },
        },
        popularFeed,
      ]

      expect(qiitaHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a user feed', () => {
      const value = 'https://qiita.com/alice/feed.atom'
      const expected: DiscoverUriHint = { key: 'qiita:posts', label: 'Posts' }

      expect(qiitaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a user feed with the extension as itself', async () => {
      const value = 'https://qiita.com/alice/feed.atom'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://qiita.com/alice/feed.atom', hint: { key: 'qiita:posts', label: 'Posts' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [qiitaHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
