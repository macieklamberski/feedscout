import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { canpanHandler } from './canpan.js'

describe('canpanHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://blog.canpan.info/alice/'],
      [true, 'https://blog.canpan.info/alice/archive/573'],
      [true, 'http://blog.canpan.info/alice/'],
      [false, 'https://example.com/alice/'],
      [false, 'https://blog.canpan.info/'],
      [false, 'https://fields.canpan.info/alice/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(canpanHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return RSS 2.0 and RDF feeds for blog', () => {
      const value = 'https://blog.canpan.info/alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.canpan.info/alice/index2_0.xml',
          hint: { key: 'canpan:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://blog.canpan.info/alice/index1_0.rdf',
          hint: { key: 'canpan:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(canpanHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the case of a mixed-case blog', () => {
      const value = 'https://blog.canpan.info/Alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.canpan.info/Alice/index2_0.xml',
          hint: { key: 'canpan:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://blog.canpan.info/Alice/index1_0.rdf',
          hint: { key: 'canpan:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(canpanHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a blog as the page writes it', () => {
      const value = 'https://blog.canpan.info/c+plus/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://blog.canpan.info/c+plus/index2_0.xml',
          hint: { key: 'canpan:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://blog.canpan.info/c+plus/index1_0.rdf',
          hint: { key: 'canpan:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(canpanHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array when the URL names no blog', () => {
      expect(canpanHandler.resolve('https://blog.canpan.info/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts key for an RSS 2.0 feed', () => {
      const value = 'https://blog.canpan.info/alice/index2_0.xml'
      const expected: DiscoverUriHint = { key: 'canpan:posts', label: 'Posts', format: 'rss' }

      expect(canpanHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an RSS 2.0 feed as itself', async () => {
      const value = 'https://blog.canpan.info/alice/index2_0.xml'
      const hint: DiscoverUriHint = { key: 'canpan:posts', label: 'Posts', format: 'rss' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [canpanHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
