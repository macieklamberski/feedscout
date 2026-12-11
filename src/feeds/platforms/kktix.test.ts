import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { kktixHandler } from './kktix.js'

describe('kktixHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.kktix.cc/'],
      [true, 'https://EXAMPLE.kktix.cc/'],
      [false, 'https://www.kktix.cc/'],
      [false, 'https://kktix.cc/'],
      [false, 'https://a.example.kktix.cc/'],
      [false, 'https://example.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(kktixHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside KKTIX', () => {
      expect(kktixHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the events feed for an organizer page', () => {
      const value = 'https://example.kktix.cc/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.kktix.cc/events.atom',
          hint: { key: 'kktix:events', label: 'Events' },
        },
      ]

      expect(kktixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the events feed for an event page', () => {
      const value = 'https://example.kktix.cc/events/a1b2c3d4'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.kktix.cc/events.atom',
          hint: { key: 'kktix:events', label: 'Events' },
        },
      ]

      expect(kktixHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feed under the page scheme for an http page', () => {
      const value = 'http://example.kktix.cc/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.kktix.cc/events.atom',
          hint: { key: 'kktix:events', label: 'Events' },
        },
      ]

      expect(kktixHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the events hint for the events feed with another locale', () => {
      const value = 'https://example.kktix.cc/events.atom?locale=ja'
      const expected: DiscoverUriHint = { key: 'kktix:events', label: 'Events' }

      expect(kktixHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return the feed URL as given for the events feed without a locale', async () => {
    const value = 'https://example.kktix.cc/events.atom'
    const options = {
      ...defaultPlatformOptions,
      handlers: [kktixHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [
      {
        uri: 'https://example.kktix.cc/events.atom',
        hint: { key: 'kktix:events', label: 'Events' },
      },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
