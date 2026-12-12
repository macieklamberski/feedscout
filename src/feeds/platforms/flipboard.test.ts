import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { flipboardHandler } from './flipboard.js'

describe('flipboardHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://flipboard.com/@ExampleNews'],
      [false, 'https://flipboard.com/section/technology'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(flipboardHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a magazine as the page writes it', async () => {
      const value = 'https://flipboard.com/@alice/c+plus-123'
      const expected: DiscoverUriEntry = {
        uri: 'https://flipboard.com/@alice/c+plus-123.rss',
        hint: { key: 'flipboard:magazine', label: 'Magazine' },
      }
      const [feed] = await flipboardHandler.resolve(value, {})

      expect(feed).toEqual(expected)
    })

    it('should return the profile feed for a profile page', () => {
      const value = 'https://flipboard.com/@example'
      const expected = [
        {
          uri: 'https://flipboard.com/@example.rss',
          hint: { key: 'flipboard:profile', label: 'Profile' },
        },
      ]

      expect(flipboardHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the magazine feed for a magazine page', () => {
      const value = 'https://flipboard.com/@example/business-arsskhdiz'
      const expected = [
        {
          uri: 'https://flipboard.com/@example/business-arsskhdiz.rss',
          hint: { key: 'flipboard:magazine', label: 'Magazine' },
        },
      ]

      expect(flipboardHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the topic feed for a topic page', () => {
      const value = 'https://flipboard.com/topic/technology'
      const expected = [
        {
          uri: 'https://flipboard.com/topic/technology.rss',
          hint: { key: 'flipboard:topic', label: 'Topic' },
        },
      ]

      expect(flipboardHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for an article page', () => {
      const value = 'https://flipboard.com/@example/business-arsskhdiz/a-lx3ygqVrTUGLodLkg_7x2g'

      expect(flipboardHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the profile hint for a profile feed', () => {
      const value = 'https://flipboard.com/@BobWrites.rss'
      const expected: DiscoverUriHint = { key: 'flipboard:profile', label: 'Profile' }

      expect(flipboardHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a profile feed as itself', async () => {
      const value = 'https://flipboard.com/@BobWrites.rss'
      const hint: DiscoverUriHint = { key: 'flipboard:profile', label: 'Profile' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [flipboardHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
