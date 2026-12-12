import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type ProducthuntUrl, parseProducthuntUrl, producthuntHandler } from './producthunt.js'

describe('parseProducthuntUrl', () => {
  it('should return the product for a product page', () => {
    const value = 'https://www.producthunt.com/products/notion'
    const expected: ProducthuntUrl = { kind: 'product', slug: 'notion' }

    expect(parseProducthuntUrl(value)).toEqual(expected)
  })

  it('should return the topic for a topic page', () => {
    const value = 'https://www.producthunt.com/topics/productivity'
    const expected: ProducthuntUrl = { kind: 'topic', topic: 'productivity' }

    expect(parseProducthuntUrl(value)).toEqual(expected)
  })

  it('should return the home page for any other page', () => {
    const value = 'https://www.producthunt.com/'
    const expected: ProducthuntUrl = { kind: 'home' }

    expect(parseProducthuntUrl(value)).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parseProducthuntUrl('https://example.com/products/notion')).toBeUndefined()
  })
})

describe('producthuntHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.producthunt.com/'],
      [false, 'https://example.com/producthunt'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(producthuntHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Product Hunt', () => {
      expect(producthuntHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    const expected = [
      {
        uri: 'https://www.producthunt.com/feed',
        hint: { key: 'producthunt:products', label: 'Products' },
      },
    ]

    it('should return the products feed for the homepage', () => {
      expect(producthuntHandler.resolve('https://www.producthunt.com/', {})).toEqual(expected)
    })

    it('should return the category and products feeds for a topic page', () => {
      const value = 'https://www.producthunt.com/topics/artificial-intelligence'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.producthunt.com/feed?category=artificial-intelligence',
          hint: { key: 'producthunt:category', label: 'Category' },
        },
        {
          uri: 'https://www.producthunt.com/feed',
          hint: { key: 'producthunt:products', label: 'Products' },
        },
      ]

      expect(producthuntHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the products hint for the feed on the bare host', () => {
      const value = 'https://producthunt.com/feed'
      const expected: DiscoverUriHint = { key: 'producthunt:products', label: 'Products' }

      expect(producthuntHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a category feed on the bare host over http as itself', async () => {
      const value = 'http://producthunt.com/feed?category=example'
      const options = {
        ...defaultPlatformOptions,
        handlers: [producthuntHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://producthunt.com/feed?category=example',
          hint: { key: 'producthunt:category', label: 'Category' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
