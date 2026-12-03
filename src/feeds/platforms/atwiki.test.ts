import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type AtwikiUrl, atwikiHandler, parseAtwikiUrl } from './atwiki.js'

describe('parseAtwikiUrl', () => {
  it('should return the wiki for a wiki page', () => {
    const expected: AtwikiUrl = { kind: 'wiki', wiki: 'mywiki' }

    expect(parseAtwikiUrl('https://w.atwiki.jp/mywiki/pages/1.html')).toEqual(expected)
  })

  it('should return undefined for the root', () => {
    expect(parseAtwikiUrl('https://w.atwiki.jp/')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseAtwikiUrl('https://example.com/mywiki')).toBeUndefined()
  })
})

describe('atwikiHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://w.atwiki.jp/example/'],
      [true, 'https://w.atwiki.jp/example/pages/1.html'],
      [true, 'https://w.atwiki.jp/example/?page=Menu'],
      [false, 'https://w.atwiki.jp/'],
      [false, 'https://atwiki.jp/news/29'],
      [false, 'https://example.com/example/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(atwikiHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(atwikiHandler.resolve('https://example.com/')).toEqual([])
    })

    it('should keep the plus of a wiki as the page writes it', async () => {
      const value = 'https://w.atwiki.jp/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'https://w.atwiki.jp/c+plus/rss10.xml',
        hint: { key: 'atwiki:updated-pages', label: 'Updated pages', format: 'rdf' },
      }
      const [updatedPagesFeed] = await atwikiHandler.resolve(value)

      expect(updatedPagesFeed).toEqual(expected)
    })

    it('should return wiki feeds for any page of the wiki', () => {
      const value = 'https://w.atwiki.jp/example/pages/1.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://w.atwiki.jp/example/rss10.xml',
          hint: { key: 'atwiki:updated-pages', label: 'Updated pages', format: 'rdf' },
        },
        {
          uri: 'https://w.atwiki.jp/example/feed.atom',
          hint: { key: 'atwiki:updated-pages', label: 'Updated pages', format: 'atom' },
        },
        {
          uri: 'https://w.atwiki.jp/example/rss10_new.xml',
          hint: { key: 'atwiki:new-pages', label: 'New pages', format: 'rdf' },
        },
      ]

      expect(atwikiHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for non-wiki path', () => {
      expect(atwikiHandler.resolve('https://w.atwiki.jp/')).toEqual([])
    })
  })
  describe('getFeedHint', () => {
    it('should return the updated pages key for the rss spelling of the RDF feed', () => {
      const value = 'https://w.atwiki.jp/example/rss'
      const expected: DiscoverUriHint = {
        key: 'atwiki:updated-pages',
        label: 'Updated pages',
        format: 'rdf',
      }

      expect(atwikiHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('discoverUrisFromPlatform', () => {
    it('should return the rss spelling of the RDF feed as itself', async () => {
      const value = 'https://w.atwiki.jp/example/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [atwikiHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: { key: 'atwiki:updated-pages', label: 'Updated pages', format: 'rdf' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
