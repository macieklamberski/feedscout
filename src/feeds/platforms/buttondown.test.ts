import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type ButtondownUrl, buttondownHandler, parseButtondownUrl } from './buttondown.js'

describe('parseButtondownUrl', () => {
  it('should return the newsletter for a newsletter page', () => {
    const expected: ButtondownUrl = { kind: 'newsletter', username: 'alice' }

    expect(parseButtondownUrl('https://buttondown.com/alice')).toEqual(expected)
  })

  it('should return undefined for the root', () => {
    expect(parseButtondownUrl('https://buttondown.com/')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseButtondownUrl('https://example.com/alice')).toBeUndefined()
  })
})

describe('buttondownHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://buttondown.com/alice'],
      [true, 'https://www.buttondown.com/user'],
      [false, 'https://buttondown.com'],
      [true, 'https://buttondown.email/alice'],
      [true, 'https://www.buttondown.email/alice'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(buttondownHandler.match(url)).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(buttondownHandler.match('not-a-url')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(buttondownHandler.resolve('https://example.com/')).toEqual([])
    })

    it('should return feed URL for newsletter', () => {
      const value = 'https://buttondown.com/alice'
      const expected = [
        {
          uri: 'https://buttondown.com/alice/rss',
          hint: { key: 'buttondown:newsletter', label: 'Newsletter' },
        },
      ]

      expect(buttondownHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', () => {
      const value = 'https://buttondown.com/c+plus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://buttondown.com/c+plus/rss',
          hint: { key: 'buttondown:newsletter', label: 'Newsletter' },
        },
      ]

      expect(buttondownHandler.resolve(value)).toEqual(expected)
    })

    it('should return feed URL regardless of subpath', () => {
      const value = 'https://buttondown.com/alice/archive'
      const expected = [
        {
          uri: 'https://buttondown.com/alice/rss',
          hint: { key: 'buttondown:newsletter', label: 'Newsletter' },
        },
      ]

      expect(buttondownHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://buttondown.com/'

      expect(buttondownHandler.resolve(value)).toEqual([])
    })

    it('should canonicalise legacy buttondown.email host to buttondown.com feed', () => {
      const value = 'https://buttondown.email/alice'
      const expected = [
        {
          uri: 'https://buttondown.com/alice/rss',
          hint: { key: 'buttondown:newsletter', label: 'Newsletter' },
        },
      ]

      expect(buttondownHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the newsletter key for a newsletter feed on the legacy host', () => {
      const value = 'https://buttondown.email/alice/rss'
      const expected: DiscoverUriHint = { key: 'buttondown:newsletter', label: 'Newsletter' }

      expect(buttondownHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a newsletter feed on the legacy host as itself', async () => {
      const value = 'https://buttondown.email/alice/rss'
      const hint: DiscoverUriHint = { key: 'buttondown:newsletter', label: 'Newsletter' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [buttondownHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
