import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { cratesIoHandler } from './cratesIo.js'

describe('cratesIoHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://crates.io/crates/example-crate'],
      [false, 'https://example.com/crates/example-crate'],
      [false, 'https://crates.io/search?q=serde'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(cratesIoHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(cratesIoHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the releases feed for a crate page', () => {
      const value = 'https://crates.io/crates/example_crate'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://static.crates.io/rss/crates/example_crate.xml',
          hint: { key: 'crates-io:releases', label: 'Releases' },
        },
        {
          uri: 'https://static.crates.io/rss/crates.xml',
          hint: { key: 'crates-io:new-crates', label: 'New crates' },
        },
        {
          uri: 'https://static.crates.io/rss/updates.xml',
          hint: { key: 'crates-io:updates', label: 'Recent updates' },
        },
      ]

      expect(cratesIoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the releases feed for a crate version page', () => {
      const value = 'https://crates.io/crates/example-crate/1.0.0'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://static.crates.io/rss/crates/example-crate.xml',
          hint: { key: 'crates-io:releases', label: 'Releases' },
        },
        {
          uri: 'https://static.crates.io/rss/crates.xml',
          hint: { key: 'crates-io:new-crates', label: 'New crates' },
        },
        {
          uri: 'https://static.crates.io/rss/updates.xml',
          hint: { key: 'crates-io:updates', label: 'Recent updates' },
        },
      ]

      expect(cratesIoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the case of the crate name', () => {
      const value = 'https://crates.io/Crates/Example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://static.crates.io/rss/crates/Example.xml',
          hint: { key: 'crates-io:releases', label: 'Releases' },
        },
        {
          uri: 'https://static.crates.io/rss/crates.xml',
          hint: { key: 'crates-io:new-crates', label: 'New crates' },
        },
        {
          uri: 'https://static.crates.io/rss/updates.xml',
          hint: { key: 'crates-io:updates', label: 'Recent updates' },
        },
      ]

      expect(cratesIoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the site-wide feeds for the home page', () => {
      const value = 'https://crates.io/'
      const expected = [
        {
          uri: 'https://static.crates.io/rss/crates.xml',
          hint: { key: 'crates-io:new-crates', label: 'New crates' },
        },
        {
          uri: 'https://static.crates.io/rss/updates.xml',
          hint: { key: 'crates-io:updates', label: 'Recent updates' },
        },
      ]

      expect(cratesIoHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return an empty array for the crate list', () => {
      expect(cratesIoHandler.resolve('https://crates.io/crates', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the releases hint for a crate releases feed', () => {
      const value = 'https://static.crates.io/rss/crates/highs.xml'
      const expected: DiscoverUriHint = { key: 'crates-io:releases', label: 'Releases' }

      expect(cratesIoHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a crate releases feed as itself', async () => {
      const value = 'https://static.crates.io/rss/crates/highs.xml'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'crates-io:releases', label: 'Releases' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [cratesIoHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
