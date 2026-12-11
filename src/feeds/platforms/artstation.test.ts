import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { artstationHandler } from './artstation.js'

describe('artstationHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.artstation.com/alice'],
      [true, 'https://artstation.com/user'],
      [true, 'https://artstation.com'],
      [true, 'https://alice.artstation.com'],
      [false, 'https://a.b.artstation.com'],
      [false, 'https://example.com'],
      [false, 'https://www.artstation.com/artwork/XnYlQm'],
      [false, 'https://www.artstation.com/robots.txt'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(artstationHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(artstationHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return feed URL for portfolio', () => {
      const value = 'https://www.artstation.com/alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.artstation.com/alice.rss',
          hint: { key: 'artstation:portfolio', label: 'Portfolio' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://www.artstation.com/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.artstation.com/c+plus.rss',
        hint: { key: 'artstation:portfolio', label: 'Portfolio' },
      }
      const [portfolioFeed] = await artstationHandler.resolve(value, {})

      expect(portfolioFeed).toEqual(expected)
    })

    it('should return feed URL regardless of subpath', () => {
      const value = 'https://www.artstation.com/alice/albums/all'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.artstation.com/alice.rss',
          hint: { key: 'artstation:portfolio', label: 'Portfolio' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for subdomain form', () => {
      const value = 'https://alice.artstation.com'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.artstation.com/alice.rss',
          hint: { key: 'artstation:portfolio', label: 'Portfolio' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for subdomain form regardless of subpath', () => {
      const value = 'https://alice.artstation.com/albums/all'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.artstation.com/alice.rss',
          hint: { key: 'artstation:portfolio', label: 'Portfolio' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return global artwork feeds for root path', () => {
      const value = 'https://www.artstation.com/'
      const expected = [
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss?sorting=latest',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return global artwork feeds for /artwork page', () => {
      const value = 'https://www.artstation.com/artwork'
      const expected = [
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss?sorting=latest',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return global artwork feeds for /artwork page with a capitalized artwork segment', () => {
      const value = 'https://www.artstation.com/Artwork'
      const expected = [
        {
          uri: 'https://www.artstation.com/artwork.rss',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
        {
          uri: 'https://www.artstation.com/artwork.rss?sorting=latest',
          hint: { key: 'artstation:artwork', label: 'Artwork' },
        },
      ]

      expect(artstationHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the portfolio hint for a portfolio feed without www', () => {
      const value = 'https://artstation.com/bobpainter.rss'
      const expected: DiscoverUriHint = { key: 'artstation:portfolio', label: 'Portfolio' }

      expect(artstationHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a portfolio feed as itself', async () => {
      const value = 'https://www.artstation.com/alice3dvfx.rss'
      const hint: DiscoverUriHint = { key: 'artstation:portfolio', label: 'Portfolio' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [artstationHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
