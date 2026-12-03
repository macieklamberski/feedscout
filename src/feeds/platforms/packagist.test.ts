import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type PackagistUrl, packagistHandler, parsePackagistUrl } from './packagist.js'

describe('parsePackagistUrl', () => {
  it('should return undefined for the JSON API', () => {
    expect(parsePackagistUrl('https://packagist.org/packages/list.json')).toBeUndefined()
    expect(parsePackagistUrl('https://packagist.org/packages/monolog/monolog.json')).toBeUndefined()
  })

  it('should return the package for a package page', () => {
    const expected: PackagistUrl = { kind: 'package', vendor: 'acme', name: 'logger' }

    expect(parsePackagistUrl('https://packagist.org/packages/acme/logger')).toEqual(expected)
  })

  it('should return the vendor for a vendor page', () => {
    const expected: PackagistUrl = { kind: 'vendor', vendor: 'acme' }

    expect(parsePackagistUrl('https://packagist.org/packages/acme')).toEqual(expected)
  })

  it('should return the extensions page', () => {
    const expected: PackagistUrl = { kind: 'extensions' }

    expect(parsePackagistUrl('https://packagist.org/extensions')).toEqual(expected)
  })

  it('should return the home page for the root', () => {
    const expected: PackagistUrl = { kind: 'home' }

    expect(parsePackagistUrl('https://packagist.org/')).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parsePackagistUrl('https://example.com/packages/acme/logger')).toBeUndefined()
  })
})

describe('packagistHandler', () => {
  describe('match', () => {
    it('should match a package page', () => {
      expect(packagistHandler.match('https://packagist.org/packages/acme/logger')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(packagistHandler.match('https://example.com/packages/acme/logger')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Packagist', () => {
      expect(packagistHandler.resolve('https://example.com/')).toEqual([])
    })

    it('should return the releases and site-wide feeds for a package page', () => {
      const value = 'https://packagist.org/packages/acme/logger'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://packagist.org/feeds/package.acme/logger.rss',
          hint: { key: 'packagist:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/package.acme/logger.atom',
          hint: { key: 'packagist:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.rss',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.atom',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.rss',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.atom',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'atom' },
        },
      ]

      expect(packagistHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a package name as the page writes it', async () => {
      const value = 'https://packagist.org/packages/acme/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://packagist.org/feeds/package.acme/c+plus.rss',
        hint: { key: 'packagist:releases', label: 'Releases', format: 'rss' },
      }
      const [releasesFeed] = await packagistHandler.resolve(value)

      expect(releasesFeed).toEqual(expected)
    })

    it('should return the releases and site-wide feeds for a package subpage', () => {
      const value = 'https://packagist.org/packages/acme/logger/stats'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://packagist.org/feeds/package.acme/logger.rss',
          hint: { key: 'packagist:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/package.acme/logger.atom',
          hint: { key: 'packagist:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.rss',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.atom',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.rss',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.atom',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'atom' },
        },
      ]

      expect(packagistHandler.resolve(value)).toEqual(expected)
    })

    it('should return the vendor and site-wide feeds for a vendor page', () => {
      const value = 'https://packagist.org/packages/acme/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://packagist.org/feeds/vendor.acme.rss',
          hint: { key: 'packagist:vendor', label: 'Vendor releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/vendor.acme.atom',
          hint: { key: 'packagist:vendor', label: 'Vendor releases', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.rss',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.atom',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.rss',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.atom',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'atom' },
        },
      ]

      expect(packagistHandler.resolve(value)).toEqual(expected)
    })

    it('should return the extension and site-wide feeds for the extensions page', () => {
      const value = 'https://packagist.org/extensions'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://packagist.org/feeds/extensions.rss',
          hint: { key: 'packagist:new-extensions', label: 'New extensions', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/extensions.atom',
          hint: { key: 'packagist:new-extensions', label: 'New extensions', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/extension-releases.rss',
          hint: {
            key: 'packagist:extension-releases',
            label: 'Extension releases',
            format: 'rss',
          },
        },
        {
          uri: 'https://packagist.org/feeds/extension-releases.atom',
          hint: {
            key: 'packagist:extension-releases',
            label: 'Extension releases',
            format: 'atom',
          },
        },
        {
          uri: 'https://packagist.org/feeds/packages.rss',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.atom',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.rss',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.atom',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'atom' },
        },
      ]

      expect(packagistHandler.resolve(value)).toEqual(expected)
    })

    it('should return the site-wide feeds for the home page', () => {
      const value = 'https://packagist.org/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://packagist.org/feeds/packages.rss',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/packages.atom',
          hint: { key: 'packagist:new-packages', label: 'New packages', format: 'atom' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.rss',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'rss' },
        },
        {
          uri: 'https://packagist.org/feeds/releases.atom',
          hint: { key: 'packagist:new-releases', label: 'New releases', format: 'atom' },
        },
      ]

      expect(packagistHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the releases hint for an RSS package feed', () => {
      const value = 'https://packagist.org/feeds/package.colorcube/rte-proc-tester.rss'
      const expected: DiscoverUriHint = {
        key: 'packagist:releases',
        label: 'Releases',
        format: 'rss',
      }

      expect(packagistHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an RSS package feed as itself', async () => {
      const value = 'https://packagist.org/feeds/package.colorcube/rte-proc-tester.rss'
      const hint: DiscoverUriHint = {
        key: 'packagist:releases',
        label: 'Releases',
        format: 'rss',
      }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [packagistHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
