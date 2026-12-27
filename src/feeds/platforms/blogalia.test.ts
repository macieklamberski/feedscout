import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { blogaliaHandler } from './blogalia.js'

describe('blogaliaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.blogalia.com/'],
      [false, 'https://blogalia.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(blogaliaHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Blogalia', () => {
      expect(blogaliaHandler.resolve('https://example.com/')).toHaveLength(0)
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

      expect(blogaliaHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a feed of the blog on www', () => {
      const value = 'https://www.blogalia.com/rss20.xml'
      const expected: DiscoverUriHint = { key: 'blogalia:posts', label: 'Posts', format: 'rss' }

      expect(blogaliaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
