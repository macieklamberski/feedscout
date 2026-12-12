import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { livedoorBlogHandler } from './livedoorBlog.js'

describe('livedoorBlogHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.blog.jp/'],
      [false, 'https://www.example.blog.jp/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(livedoorBlogHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return RDF and Atom feeds for blog', () => {
      const value = 'https://example.doorblog.jp/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.doorblog.jp/index.rdf',
          hint: { key: 'livedoor-blog:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'https://example.doorblog.jp/atom.xml',
          hint: { key: 'livedoor-blog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(livedoorBlogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return category and posts feeds for category page', () => {
      const value = 'https://example.blog.jp/archives/cat_184845.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.blog.jp/archives/cat_184845.xml',
          hint: { key: 'livedoor-blog:category', label: 'Category', format: 'rdf' },
        },
        {
          uri: 'https://example.blog.jp/index.rdf',
          hint: { key: 'livedoor-blog:posts', label: 'Posts', format: 'rdf' },
        },
        {
          uri: 'https://example.blog.jp/atom.xml',
          hint: { key: 'livedoor-blog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(livedoorBlogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for the apex domain', () => {
      expect(livedoorBlogHandler.resolve('https://blog.jp/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for an RDF feed', () => {
      const value = 'https://example.ldblog.jp/index.rdf'
      const expected: DiscoverUriHint = {
        key: 'livedoor-blog:posts',
        label: 'Posts',
        format: 'rdf',
      }

      expect(livedoorBlogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an RDF feed as itself', async () => {
      const value = 'https://example.ldblog.jp/index.rdf'
      const options = {
        ...defaultPlatformOptions,
        handlers: [livedoorBlogHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'livedoor-blog:posts', label: 'Posts', format: 'rdf' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
