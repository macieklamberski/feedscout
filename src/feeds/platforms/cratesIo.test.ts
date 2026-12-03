import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type CratesIoUrl, cratesIoHandler, parseCratesIoUrl } from './cratesIo.js'

describe('parseCratesIoUrl', () => {
  it('should return the crate for a crate page', () => {
    const expected: CratesIoUrl = { kind: 'crate', crate: 'serde' }

    expect(parseCratesIoUrl('https://crates.io/crates/serde')).toEqual(expected)
  })

  it('should return the home page for the root', () => {
    const expected: CratesIoUrl = { kind: 'home' }

    expect(parseCratesIoUrl('https://crates.io/')).toEqual(expected)
  })

  it('should return undefined for another page', () => {
    expect(parseCratesIoUrl('https://crates.io/search?q=serde')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseCratesIoUrl('https://example.com/crates/serde')).toBeUndefined()
  })

  it('should return undefined for a url that does not parse', () => {
    expect(parseCratesIoUrl('not a url')).toBeUndefined()
  })
})

describe('cratesIoHandler', () => {
  describe('match', () => {
    it('should match a crate page', () => {
      expect(cratesIoHandler.match('https://crates.io/crates/example-crate')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(cratesIoHandler.match('https://example.com/crates/example-crate')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(cratesIoHandler.resolve('https://example.com/')).toEqual([])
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

      expect(cratesIoHandler.resolve(value)).toEqual(expected)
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

      expect(cratesIoHandler.resolve(value)).toEqual(expected)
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

      expect(cratesIoHandler.resolve(value)).toEqual(expected)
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

      expect(cratesIoHandler.resolve(value)).toEqual(expected)
    })

    it('should return an empty array for the crate list', () => {
      expect(cratesIoHandler.resolve('https://crates.io/crates')).toEqual([])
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
