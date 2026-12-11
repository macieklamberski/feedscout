import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { acomicsHandler } from './acomics.js'

describe('acomicsHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://acomics.ru/~DaveComic'],
      [true, 'https://acomics.ru/-Alicecomic/list2'],
      [false, 'https://acomics.ru/~'],
      [false, 'https://acomics.ru/comics'],
      [false, 'https://acomics.ru/'],
      [false, 'https://example.com/~DaveComic'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(acomicsHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Acomics', () => {
      expect(acomicsHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the issues feed for a comic', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acomics.ru/~DaveComic/rss',
          hint: { key: 'acomics:issues', label: 'Issues' },
        },
      ]

      expect(acomicsHandler.resolve('https://www.acomics.ru/~DaveComic/1', {})).toEqual(expected)
    })

    it('should keep the plus of a comic as the page writes it', () => {
      const value = 'https://acomics.ru/~C+Plus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acomics.ru/~C+Plus/rss',
          hint: { key: 'acomics:issues', label: 'Issues' },
        },
      ]

      expect(acomicsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the subscriptions feed for a user', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acomics.ru/-Alicecomic/rss',
          hint: { key: 'acomics:subscriptions', label: 'Subscriptions' },
        },
      ]

      expect(acomicsHandler.resolve('https://acomics.ru/-Alicecomic', {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the issues key for a comic feed', () => {
      const value = 'https://acomics.ru/~DaveComic/rss'
      const expected: DiscoverUriHint = { key: 'acomics:issues', label: 'Issues' }

      expect(acomicsHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('as a feed URL input', () => {
    it('should return a comic feed as given', async () => {
      const value = 'https://acomics.ru/~DaveComic/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [acomicsHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acomics.ru/~DaveComic/rss',
          hint: { key: 'acomics:issues', label: 'Issues' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
