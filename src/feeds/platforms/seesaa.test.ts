import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { seesaaHandler } from './seesaa.js'

describe('seesaaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.seesaa.net'],
      [true, 'https://example.iiblog.jp/'],
      [true, 'https://example.sokuho.org/'],
      [false, 'https://seesaa.net'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(seesaaHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Seesaa', () => {
      expect(seesaaHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return RSS 2.0, RDF and podcast feeds for blog', () => {
      const value = 'https://alice.seesaa.net'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.seesaa.net/index20.rdf',
          hint: { key: 'seesaa:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.seesaa.net/index.rdf',
          hint: { key: 'seesaa:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'https://alice.seesaa.net/index_custom.rdf',
          hint: { key: 'seesaa:podcast', label: 'Podcast', format: 'rss' },
        },
      ]

      expect(seesaaHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed under another top-level domain', () => {
      const value = 'https://alice.seesaa.space/index_custom.rdf'
      const expected: DiscoverUriHint = {
        key: 'seesaa:podcast',
        label: 'Podcast',
        format: 'rss',
      }

      expect(seesaaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an http RDF posts feed on stablo.jp as itself', async () => {
      const value = 'http://alice.stablo.jp/index.rdf'
      const options = {
        ...defaultPlatformOptions,
        handlers: [seesaaHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'seesaa:posts',
            label: 'Posts',
            format: 'rdf',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
