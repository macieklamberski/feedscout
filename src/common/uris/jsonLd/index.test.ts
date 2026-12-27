import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import { getJsonLdNodes, isJsonLdType, readJsonLdUris } from './index.js'

const createPage = (jsonLd: unknown): string => {
  return `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
}

describe('getJsonLdNodes', () => {
  it('should read every block, array and graph', () => {
    const value = `
      ${createPage({ '@graph': [{ '@type': 'WebSite' }, { '@graph': { '@type': 'Blog' } }] })}
      ${createPage([{ '@type': 'Person' }])}
    `
    const expected = ['Person', 'WebSite', 'Blog']
    const types = getJsonLdNodes(value)
      .map((node) => node['@type'])
      .filter(Boolean)

    expect(types).toEqual(expected)
  })

  it('should skip values that are no objects', () => {
    const value = createPage(['Blog', null, 1])

    expect(getJsonLdNodes(value)).toHaveLength(0)
  })

  it('should read deeply nested graphs', () => {
    const depth = 5000
    const value = `<script type="application/ld+json">${'{"@graph":'.repeat(depth)}{}${'}'.repeat(depth)}</script>`

    expect(getJsonLdNodes(value)).toHaveLength(depth + 1)
  })
})

describe('isJsonLdType', () => {
  it('should match one of several types in any letter case', () => {
    const value = { '@type': ['Thing', 'datafeed'] }

    expect(isJsonLdType(value, ['DataFeed'])).toBe(true)
  })

  it('should not match a node without a type', () => {
    expect(isJsonLdType({}, ['DataFeed'])).toBe(false)
  })
})

describe('readJsonLdUris', () => {
  it('should return every url a DataFeed names', () => {
    const value = createPage({
      '@type': 'DataFeed',
      url: 'https://example.com/feed.xml',
      mainEntityOfPage: '/rss.xml',
      sameAs: ['https://example.org/feed.xml', 'https://example.org/atom.xml'],
    })
    const expected = [
      'https://example.com/feed.xml',
      'https://example.com/rss.xml',
      'https://example.org/feed.xml',
      'https://example.org/atom.xml',
    ]

    expect(readJsonLdUris(value, 'https://example.com/blog', resolveUrl)).toEqual(expected)
  })

  it('should resolve a relative url against the base of the page', () => {
    const value = `<base href="https://example.org/">${createPage({ '@type': 'DataFeed', url: '/rss.xml' })}`
    const expected = ['https://example.org/rss.xml']

    expect(readJsonLdUris(value, 'https://example.com/blog', resolveUrl)).toEqual(expected)
  })

  it('should skip a value that is no url', () => {
    const value = createPage({
      '@type': 'DataFeed',
      url: 'Example feed',
      mainEntityOfPage: { '@id': 'https://example.com/blog' },
    })

    expect(readJsonLdUris(value, 'https://example.com/blog', resolveUrl)).toHaveLength(0)
  })

  it('should skip the url of another type', () => {
    const value = createPage({ '@type': 'Blog', url: 'https://example.com/feed.xml' })

    expect(readJsonLdUris(value, 'https://example.com/blog', resolveUrl)).toHaveLength(0)
  })
})
