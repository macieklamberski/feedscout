import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { observableHandler } from './observable.js'

describe('observableHandler', () => {
  describe('match', () => {
    it('should match an observablehq.com URL', () => {
      expect(observableHandler.match('https://observablehq.com/@alice', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(observableHandler.match('https://example.com', {})).toBe(false)
    })

    const unclaimedUrls = [
      'https://observablehq.com/about',
      'https://observablehq.com/',
      'https://example.com/@alice',
    ]

    it.each(unclaimedUrls)('should not match %s', (value) => {
      expect(observableHandler.match(value, {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed URL for user', () => {
      const value = 'https://observablehq.com/@alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/@alice.rss',
          hint: { key: 'observable:notebooks', label: 'Notebooks' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for collection', () => {
      const value = 'https://observablehq.com/@observablehq/collection/visualization'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/collection/@observablehq/visualization.rss',
          hint: { key: 'observable:collection', label: 'Collection' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a collection as the page writes it', async () => {
      const value = 'https://observablehq.com/@observablehq/collection/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://api.observablehq.com/collection/@observablehq/c+plus.rss',
        hint: { key: 'observable:collection', label: 'Collection' },
      }
      const [collectionFeed] = await observableHandler.resolve(value, {})

      expect(collectionFeed).toEqual(expected)
    })

    it('should return recent feed for /public sorted by publish time', () => {
      const value = 'https://observablehq.com/public?sort=publish_time'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return recent feed for /public sorted by publish time in another case', () => {
      const value = 'https://observablehq.com/public?sort=Publish_Time'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /public', () => {
      const value = 'https://observablehq.com/public'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /public with a capitalized public segment', () => {
      const value = 'https://observablehq.com/Public'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /public with trailing slash', () => {
      const value = 'https://observablehq.com/public/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://observablehq.com/'

      expect(observableHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return recent feed for /recent', () => {
      const value = 'https://observablehq.com/recent'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return recent feed for /recent with a capitalized recent segment', () => {
      const value = 'https://observablehq.com/Recent'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /trending', () => {
      const value = 'https://observablehq.com/trending'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /trending with a capitalized trending segment', () => {
      const value = 'https://observablehq.com/Trending'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return recent feed for /recent with trailing slash', () => {
      const value = 'https://observablehq.com/recent/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return trending feed for /trending with trailing slash', () => {
      const value = 'https://observablehq.com/trending/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.observablehq.com/documents/trending.rss',
          hint: { key: 'observable:trending', label: 'Trending' },
        },
        {
          uri: 'https://api.observablehq.com/documents/public.rss',
          hint: { key: 'observable:recent', label: 'Recent' },
        },
      ]

      expect(observableHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the notebooks hint for a user feed', () => {
      const value = 'https://api.observablehq.com/documents/@alicedraws.rss'
      const expected: DiscoverUriHint = { key: 'observable:notebooks', label: 'Notebooks' }

      expect(observableHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a user feed as itself', async () => {
      const value = 'https://api.observablehq.com/documents/@alicedraws.rss'
      const hint: DiscoverUriHint = { key: 'observable:notebooks', label: 'Notebooks' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [observableHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
