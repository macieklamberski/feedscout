import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../common/types.js'
import { getReadLink } from '../common/utils.js'
import { withDeclaredFeeds } from './links.js'

const pageUrl = 'https://example.com/blog/a-post/'

const readFeeds = (
  content: string,
  entries: Array<DiscoverUriEntry | undefined> = [],
): Array<DiscoverUriEntry> => {
  return withDeclaredFeeds(entries, content, getReadLink(pageUrl, { content }))
}

describe('withDeclaredFeeds', () => {
  it('should add the declared feeds after the given ones in page order', () => {
    const value = `
      <link rel="alternate" type="application/rss+xml" href="https://example.com/feed/">
      <link rel="alternate" type="application/atom+xml" href="https://example.com/feed/atom/">
    `
    const entries = [{ uri: 'https://example.com/feed/podcast/' }]
    const expected: Array<DiscoverUriEntry> = [
      { uri: 'https://example.com/feed/podcast/' },
      { uri: 'https://example.com/feed/' },
      { uri: 'https://example.com/feed/atom/' },
    ]

    expect(readFeeds(value, entries)).toEqual(expected)
  })

  it('should add the declared comments feed', () => {
    const value =
      '<link rel="alternate" type="application/rss+xml" href="https://example.com/comments/feed/">'
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://example.com/comments/feed/' }]

    expect(readFeeds(value)).toEqual(expected)
  })

  it('should resolve a relative link against the page', () => {
    const value = '<link rel="alternate" type="application/rss+xml" href="feed/">'
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://example.com/blog/a-post/feed/' }]

    expect(readFeeds(value)).toEqual(expected)
  })

  it('should resolve a relative link against the base href', () => {
    const value = `
      <base href="https://example.org/site/">
      <link rel="alternate" type="application/rss+xml" href="feed/">
    `
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://example.org/site/feed/' }]

    expect(readFeeds(value)).toEqual(expected)
  })

  it('should keep the entry of a feed the page declares with its query in another order', () => {
    const value =
      '<link rel="alternate" type="application/rss+xml" href="https://example.com/?lang=en&feed=podcast">'
    const entries: Array<DiscoverUriEntry> = [
      {
        uri: 'https://example.com/?feed=podcast&lang=en',
        hint: { key: 'powerpress:podcast', label: 'Podcast' },
      },
    ]

    expect(readFeeds(value, entries)).toEqual(entries)
  })

  it('should add a feed declared twice once', () => {
    const value =
      '<link rel="alternate" type="application/rss+xml" href="https://example.com/feed/">'.repeat(2)
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://example.com/feed/' }]

    expect(readFeeds(value)).toEqual(expected)
  })

  it('should skip a declared feed given as one of the alternatives of an entry', () => {
    const value =
      '<link rel="alternate" type="application/rss+xml" href="https://example.com/?feed=rss2">'
    const entries: Array<DiscoverUriEntry> = [
      { uri: ['https://example.com/feed/', 'https://example.com/?feed=rss2'] },
    ]

    expect(readFeeds(value, entries)).toEqual(entries)
  })

  it('should drop an absent entry', () => {
    expect(readFeeds('', [undefined])).toHaveLength(0)
  })

  it('should skip an alternate link of a type that names no feed', () => {
    const value = '<link rel="alternate" hreflang="de" href="https://example.com/de/">'

    expect(readFeeds(value)).toHaveLength(0)
  })

  it('should skip the REST API address WordPress declares', () => {
    const value =
      '<link rel="alternate" type="application/json" href="https://example.com/wp-json/wp/v2/posts/1">'

    expect(readFeeds(value)).toHaveLength(0)
  })

  it('should stay linear on a page that declares many feeds', () => {
    const links = Array.from({ length: 100_000 }, (_, index) => {
      return `<link rel="feed" href="/${index}">`
    })
    const value = links.join('')

    expect(readFeeds(value)).toHaveLength(100_000)
  })

  it('should skip a declared link whose address does not parse', () => {
    const value = '<link rel="alternate" type="application/rss+xml" href="https://[">'

    expect(readFeeds(value)).toHaveLength(0)
  })
})
