import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { hautetfortHandler } from './hautetfort.js'

describe('hautetfortHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'http://bob.hautetfort.com/'],
      [false, 'https://hautetfort.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(hautetfortHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a category as the page writes it', async () => {
      const value = 'http://alice.hautetfort.com/archives/category/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'http://alice.hautetfort.com/c+plus/index.rss',
        hint: { key: 'hautetfort:category', label: 'Category' },
      }
      const [categoryFeed] = await hautetfortHandler.resolve(value, {})

      expect(categoryFeed).toEqual(expected)
    })

    it('should return empty array for a URL outside the platform', () => {
      expect(hautetfortHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the blog feeds on http for a blog page', () => {
      const value = 'https://carol.blogspirit.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://carol.blogspirit.com/atom.xml',
          hint: { key: 'hautetfort:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://carol.blogspirit.com/index.rss',
          hint: { key: 'hautetfort:posts', label: 'Posts', format: 'rss' },
        },
      ]

      expect(hautetfortHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the category feed and the blog feeds for a category page', () => {
      const value = 'http://alice.hautetfort.com/histoire/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.hautetfort.com/histoire/index.rss',
          hint: { key: 'hautetfort:category', label: 'Category' },
        },
        {
          uri: 'http://alice.hautetfort.com/atom.xml',
          hint: { key: 'hautetfort:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://alice.hautetfort.com/index.rss',
          hint: { key: 'hautetfort:posts', label: 'Posts', format: 'rss' },
        },
      ]

      expect(hautetfortHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for an Atom feed', () => {
      const value = 'http://carol.blogspirit.com/atom.xml'
      const expected: DiscoverUriHint = { key: 'hautetfort:posts', label: 'Posts', format: 'atom' }

      expect(hautetfortHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an Atom feed as itself', async () => {
      const value = 'http://carol.blogspirit.com/atom.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [hautetfortHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'hautetfort:posts', label: 'Posts', format: 'atom' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
