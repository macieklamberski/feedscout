import { describe, expect, it } from 'bun:test'
import { readJsonLdFeed } from './jsonLd.js'

const createPage = (jsonLd: unknown): string => {
  return `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
}

describe('readJsonLdFeed', () => {
  it('should read a DataFeed with an entry', () => {
    const value = createPage({
      '@type': 'DataFeed',
      name: 'Example\n Feed',
      description: 'A feed about examples',
      dataFeedElement: [{ '@type': 'DataFeedItem' }],
    })
    const expected = {
      title: 'Example Feed',
      description: 'A feed about examples',
    }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should read a Blog with a single post that is not in an array', () => {
    const value = createPage({
      '@type': 'Blog',
      name: 'Example Blog',
      blogPost: { '@type': 'BlogPosting' },
    })
    const expected = { title: 'Example Blog' }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should read a Blog that lists its posts under blogPosts', () => {
    const value = createPage({
      '@type': 'Blog',
      name: 'Example Blog',
      blogPosts: [{ '@type': 'BlogPosting' }],
    })
    const expected = { title: 'Example Blog' }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should skip a Blog without posts and read the one that has them', () => {
    const value = createPage([
      { '@type': 'Blog', name: 'Empty' },
      { '@type': 'Blog', name: 'Example Blog', blogPost: [{ '@type': 'BlogPosting' }] },
    ])
    const expected = { title: 'Example Blog' }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should leave out a name that is no text', () => {
    const value = createPage({
      '@type': 'Blog',
      name: { '@value': 'Example Blog' },
      blogPost: [{ '@type': 'BlogPosting' }],
    })

    expect(readJsonLdFeed(value)).toEqual({})
  })

  it('should return undefined for a post that is part of a Blog', () => {
    const value = createPage({
      '@type': 'BlogPosting',
      isPartOf: { '@type': 'Blog', blogPost: [{ '@type': 'BlogPosting' }] },
    })

    expect(readJsonLdFeed(value)).toBeUndefined()
  })

  it('should return undefined for an empty list of entries', () => {
    const value = createPage({ '@type': 'DataFeed', dataFeedElement: [] })

    expect(readJsonLdFeed(value)).toBeUndefined()
  })

  it('should return undefined for another type that lists posts', () => {
    const value = createPage({ '@type': 'WebSite', blogPost: [{ '@type': 'BlogPosting' }] })

    expect(readJsonLdFeed(value)).toBeUndefined()
  })
})
