import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { comicfuryHandler } from './comicfury.js'

describe('comicfuryHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://carolcomic.thecomicseries.com/'],
      [false, 'https://www.thecomicseries.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(comicfuryHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the comic feed on the comic domain', () => {
      const value = 'https://carolcomic.thecomicstrip.org/comics/1'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://carolcomic.thecomicstrip.org/rss',
          hint: { key: 'comicfury:comic', label: 'Comic' },
        },
      ]

      expect(comicfuryHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the comic feed on thecomicseries.com for a profile', () => {
      const value = 'https://comicfury.com/comicprofile.php?url=bobcomic'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bobcomic.thecomicseries.com/rss',
          hint: { key: 'comicfury:comic', label: 'Comic' },
        },
      ]

      expect(comicfuryHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the reader feed for a reader page', () => {
      const value = 'https://comicfury.com/read/alicecomic/archive'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://comicfury.com/read/alicecomic/rss',
          hint: { key: 'comicfury:reader', label: 'Comic in the ComicFury reader' },
        },
      ]

      expect(comicfuryHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return an empty array for a URL outside ComicFury', () => {
      expect(comicfuryHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the comic hint for a comic feed on cfw.me', () => {
      const value = 'https://alice.cfw.me/rss'
      const expected: DiscoverUriHint = { key: 'comicfury:comic', label: 'Comic' }

      expect(comicfuryHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a comic feed as itself', async () => {
      const value = 'https://alice.thecomicseries.com/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [comicfuryHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.thecomicseries.com/rss',
          hint: { key: 'comicfury:comic', label: 'Comic' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
