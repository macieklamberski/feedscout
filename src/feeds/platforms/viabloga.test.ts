import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { viablogaHandler } from './viabloga.js'

describe('viablogaHandler', () => {
  describe('match', () => {
    it('should match a blog URL', () => {
      expect(viablogaHandler.match('http://alice.viabloga.com/', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(viablogaHandler.match('http://example.com/', {})).toBe(false)
    })

    const otherUrls = [
      'http://www.viabloga.com/',
      'http://www.alice.viabloga.com/',
      'http://viabloga.com/',
    ]

    it.each(otherUrls)('should not match %s', (url) => {
      expect(viablogaHandler.match(url, {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the posts, comments and wiki feeds for blog', () => {
      const value = 'http://alice.viabloga.com/news/canal-du-midi'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.viabloga.com/index.xml',
          hint: { key: 'viabloga:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://alice.viabloga.com/atom.xml',
          hint: { key: 'viabloga:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://alice.viabloga.com/index.rdf',
          hint: { key: 'viabloga:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'http://alice.viabloga.com/comments.xml',
          hint: { key: 'viabloga:comments', label: 'Comments', format: 'rss' },
        },
        {
          uri: 'http://alice.viabloga.com/wiki.rdf',
          hint: { key: 'viabloga:wiki', label: 'Wiki', format: 'rdf' },
        },
      ]

      expect(viablogaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the category feed and the blog feeds for a category page', () => {
      const value = 'http://alice.viabloga.com/cinema.shtml'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.viabloga.com/cinema.xml',
          hint: { key: 'viabloga:category', label: 'Category', format: 'rss' },
        },
        {
          uri: 'http://alice.viabloga.com/index.xml',
          hint: { key: 'viabloga:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://alice.viabloga.com/atom.xml',
          hint: { key: 'viabloga:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://alice.viabloga.com/index.rdf',
          hint: { key: 'viabloga:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'http://alice.viabloga.com/comments.xml',
          hint: { key: 'viabloga:comments', label: 'Comments', format: 'rss' },
        },
        {
          uri: 'http://alice.viabloga.com/wiki.rdf',
          hint: { key: 'viabloga:wiki', label: 'Wiki', format: 'rdf' },
        },
      ]

      expect(viablogaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a category as the page writes it', async () => {
      const value = 'http://alice.viabloga.com/c+plus.shtml'
      const expected: DiscoverUriEntry = {
        uri: 'http://alice.viabloga.com/c+plus.xml',
        hint: { key: 'viabloga:category', label: 'Category', format: 'rss' },
      }
      const [categoryFeed] = await viablogaHandler.resolve(value, {})

      expect(categoryFeed).toEqual(expected)
    })

    it('should return empty array for a URL outside Viabloga', () => {
      expect(viablogaHandler.resolve('http://example.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for an Atom feed without its extension', () => {
      const value = 'http://alice.viabloga.com/atom'
      const expected: DiscoverUriHint = { key: 'viabloga:posts', label: 'Posts', format: 'atom' }

      expect(viablogaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an Atom feed without its extension as itself', async () => {
      const value = 'http://alice.viabloga.com/atom'
      const hint: DiscoverUriHint = { key: 'viabloga:posts', label: 'Posts', format: 'atom' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [viablogaHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
