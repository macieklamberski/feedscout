import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { neocitiesHandler } from './neocities.js'

describe('neocitiesHandler', () => {
  describe('match', () => {
    it('should match a site subdomain', () => {
      expect(neocitiesHandler.match('https://example-site.neocities.org/', {})).toBe(true)
    })

    it('should match a subdomain named static', () => {
      expect(neocitiesHandler.match('https://static.neocities.org/', {})).toBe(true)
    })

    it('should match a profile path on the main host', () => {
      expect(neocitiesHandler.match('https://neocities.org/site/example-site', {})).toBe(true)
    })

    it('should match a profile path on the main host with a capitalized site segment', () => {
      expect(neocitiesHandler.match('https://neocities.org/Site/example-site', {})).toBe(true)
    })

    it('should not match the main host without a site path', () => {
      expect(neocitiesHandler.match('https://neocities.org/', {})).toBe(false)
      expect(neocitiesHandler.match('https://neocities.org/browse', {})).toBe(false)
    })

    it('should not match the www host without a site path', () => {
      expect(neocitiesHandler.match('https://www.neocities.org/', {})).toBe(false)
    })

    it('should not match a nested subdomain', () => {
      expect(neocitiesHandler.match('https://blog.example-site.neocities.org/', {})).toBe(false)
    })

    it('should not match a custom domain', () => {
      expect(neocitiesHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should not match invalid URLs', () => {
      expect(neocitiesHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the updates feed for a site subdomain', () => {
      const value = 'https://example-site.neocities.org/'
      const expected = [
        {
          uri: 'https://neocities.org/site/example-site.rss',
          hint: { key: 'neocities:updates', label: 'Site updates' },
        },
      ]

      expect(neocitiesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the updates feed for a profile path', () => {
      const value = 'https://neocities.org/site/example-site'
      const expected = [
        {
          uri: 'https://neocities.org/site/example-site.rss',
          hint: { key: 'neocities:updates', label: 'Site updates' },
        },
      ]

      expect(neocitiesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://neocities.org/site/alice+bob'
      const expected: DiscoverUriEntry = {
        uri: 'https://neocities.org/site/alice+bob.rss',
        hint: { key: 'neocities:updates', label: 'Site updates' },
      }
      const [updatesFeed] = await neocitiesHandler.resolve(value, {})

      expect(updatesFeed).toEqual(expected)
    })

    it('should return an empty array for the main host root', () => {
      expect(neocitiesHandler.resolve('https://neocities.org/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the updates hint for a site feed on the www host', () => {
      const value = 'https://www.neocities.org/site/alice.rss'
      const expected: DiscoverUriHint = { key: 'neocities:updates', label: 'Site updates' }

      expect(neocitiesHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('as a feed URL input', () => {
    it('should return a site feed on the www host as given', async () => {
      const value = 'https://www.neocities.org/site/alice.rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [neocitiesHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'neocities:updates', label: 'Site updates' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
