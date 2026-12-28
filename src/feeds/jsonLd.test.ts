import { describe, expect, it } from 'bun:test'
import { readJsonLdFeed } from './jsonLd.js'

const createPage = (jsonLd: unknown): string => {
  return `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
}

describe('readJsonLdFeed', () => {
  it('should read the name and the description of a Blog', () => {
    const value = createPage({
      '@type': 'Blog',
      name: 'Example\n Blog',
      description: 'A blog about examples',
      blogPost: [{ '@type': 'BlogPosting' }],
    })
    const expected = {
      title: 'Example Blog',
      description: 'A blog about examples',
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

  it('should read a Blog that has several types', () => {
    const value = createPage({
      '@type': ['CreativeWork', 'Blog'],
      name: 'Example Blog',
      blogPost: [{ '@type': 'BlogPosting' }],
    })
    const expected = { title: 'Example Blog' }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should read a Blog in a graph', () => {
    const value = createPage({
      '@graph': [
        { '@type': 'WebSite', name: 'Example Site' },
        { '@type': 'Blog', name: 'Example Blog', blogPost: [{ '@type': 'BlogPosting' }] },
      ],
    })
    const expected = { title: 'Example Blog' }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should read a Blog in deeply nested graphs', () => {
    const depth = 5000
    const blog = '{"@type":"Blog","name":"Example Blog","blogPost":{}}'
    const value = `<script type="application/ld+json">${'{"@graph":'.repeat(depth)}${blog}${'}'.repeat(depth)}</script>`
    const expected = { title: 'Example Blog' }

    expect(readJsonLdFeed(value)).toEqual(expected)
  })

  it('should read a Blog in a later block', () => {
    const value = `
      ${createPage({ '@type': 'WebSite' })}
      ${createPage({ '@type': 'Blog', name: 'Example Blog', blogPost: [{ '@type': 'BlogPosting' }] })}
    `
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

  it('should return undefined for an empty list of posts', () => {
    const value = createPage({ '@type': 'Blog', blogPost: [] })

    expect(readJsonLdFeed(value)).toBeUndefined()
  })

  it('should return undefined for posts that are no objects', () => {
    const value = createPage({ '@type': 'Blog', blogPost: ['https://example.com/blog/post'] })

    expect(readJsonLdFeed(value)).toBeUndefined()
  })

  it('should return undefined for another type that lists posts', () => {
    const value = createPage({ '@type': 'WebSite', blogPost: [{ '@type': 'BlogPosting' }] })

    expect(readJsonLdFeed(value)).toBeUndefined()
  })
})
