import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { blogaliaHandler } from './blogalia.js'

describe('blogaliaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.blogalia.com/'],
      [true, 'https://www.blogalia.com/'],
      [false, 'https://www.example.blogalia.com/'],
      [false, 'https://blogalia.com/'],
      [false, 'https://example.blogia.com/'],
      [false, 'https://example.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(blogaliaHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Blogalia', () => {
      expect(blogaliaHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return RDF and RSS feeds for a blog', () => {
      const value = 'https://example.blogalia.com/historias/12345'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.blogalia.com/rdf.xml',
          hint: { key: 'blogalia:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'https://example.blogalia.com/rss20.xml',
          hint: { key: 'blogalia:posts', label: 'Posts', format: 'rss' },
        },
      ]

      expect(blogaliaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the page scheme for an http blog', () => {
      const value = 'http://example.blogalia.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.blogalia.com/rdf.xml',
          hint: { key: 'blogalia:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'http://example.blogalia.com/rss20.xml',
          hint: { key: 'blogalia:posts', label: 'Posts', format: 'rss' },
        },
      ]

      expect(blogaliaHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a feed of the blog on www', () => {
      const value = 'https://www.blogalia.com/rss20.xml'
      const expected: DiscoverUriHint = { key: 'blogalia:posts', label: 'Posts', format: 'rss' }

      expect(blogaliaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed as itself', async () => {
      const value = 'https://www.blogalia.com/rdf.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [blogaliaHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.blogalia.com/rdf.xml',
          hint: { key: 'blogalia:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
