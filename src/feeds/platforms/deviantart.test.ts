import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { deviantartHandler } from './deviantart.js'

describe('deviantartHandler', () => {
  describe('match', () => {
    it('should match DeviantArt URLs', () => {
      expect(deviantartHandler.match('https://www.deviantart.com/alice', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(deviantartHandler.match('https://example.com/alice', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return RSS feed URL for user profile', () => {
      const value = 'https://deviantart.com/alice'
      const expected = [
        {
          uri: 'https://backend.deviantart.com/rss.xml?type=deviation&q=by:alice%20sort:time%20meta:all',
          hint: { key: 'deviantart:deviations', label: 'Deviations' },
        },
      ]

      expect(deviantartHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for specific gallery folder', () => {
      const value = 'https://deviantart.com/alice/gallery/123456/folder-name'
      const expected = [
        {
          uri: 'https://backend.deviantart.com/rss.xml?type=deviation&q=gallery:alice/123456',
          hint: { key: 'deviantart:gallery', label: 'Gallery' },
        },
      ]

      expect(deviantartHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for favourites', () => {
      const value = 'https://deviantart.com/alice/favourites'
      const expected = [
        {
          uri: 'https://backend.deviantart.com/rss.xml?type=deviation&q=favby:alice',
          hint: { key: 'deviantart:favorites', label: 'Favorites' },
        },
      ]

      expect(deviantartHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for tag page', () => {
      const value = 'https://deviantart.com/tag/photography'

      expect(deviantartHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return RSS feed URL for journal page', () => {
      const value = 'https://deviantart.com/alice/journal'
      const expected = [
        {
          uri: 'https://backend.deviantart.com/rss.xml?type=journal&q=by:alice',
          hint: { key: 'deviantart:journal', label: 'Journal' },
        },
      ]

      expect(deviantartHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for the daily deviations page', () => {
      const value = 'https://deviantart.com/daily-deviations'

      expect(deviantartHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return no feeds for a page outside DeviantArt', () => {
      const value = 'https://www.artstation.com/alice'
      const expected: Array<DiscoverUriEntry> = []

      expect(deviantartHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the deviations hint for a feed of the bare gallery query', () => {
      const value = 'https://backend.deviantart.com/rss.xml?q=gallery%3Aalice'
      const expected: DiscoverUriHint = { key: 'deviantart:deviations', label: 'Deviations' }

      expect(deviantartHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the tag hint for a plain tag feed', () => {
      const value = 'https://backend.deviantart.com/rss.xml?type=deviation&q=tag:green'
      const expected: DiscoverUriHint = { key: 'deviantart:tag', label: 'Tag' }

      expect(deviantartHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the daily deviations hint for the daily deviations feed', () => {
      const value = 'https://backend.deviantart.com/rss.xml?q=special:dd'
      const expected: DiscoverUriHint = {
        key: 'deviantart:daily-deviations',
        label: 'Daily Deviations',
      }

      expect(deviantartHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return a deviations feed of the gallery type as itself', async () => {
    const value = 'http://backend.deviantart.com/rss.xml?q=by%3Aalice&type=gallery'
    const expected: Array<DiscoverUriEntry> = [
      { uri: value, hint: { key: 'deviantart:deviations', label: 'Deviations' } },
    ]
    const result = await discoverUrisFromPlatform(undefined, undefined, {
      ...defaultPlatformOptions,
      handlers: [deviantartHandler],
      baseUrl: value,
    })

    expect(result).toEqual(expected)
  })
})
