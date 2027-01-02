import { describe, expect, it } from 'bun:test'
import { parseFeed } from 'feedsmith'
import type { DiscoverUriHint } from '../types.js'
import { composeHint, getFeedSiteUrl } from './feeds.js'

describe('composeHint', () => {
  it('should return hint with key and label for valid key', () => {
    const value = 'youtube:all'
    const expected = {
      key: 'youtube:all',
      label: 'All uploads',
    }

    expect(composeHint(value)).toEqual(expected)
  })

  it('should return hint with key and label for another valid key', () => {
    const value = 'reddit:posts'
    const expected = {
      key: 'reddit:posts',
      label: 'Posts',
    }

    expect(composeHint(value)).toEqual(expected)
  })

  it('should return hint with format when a format is given', () => {
    const expected: DiscoverUriHint = {
      key: 'wordpress:posts',
      label: 'Posts',
      format: 'atom',
    }

    expect(composeHint('wordpress:posts', 'atom')).toEqual(expected)
  })

  it('should not return format when no format is given', () => {
    const expected: DiscoverUriHint = { key: 'youtube:all', label: 'All uploads' }

    expect(composeHint('youtube:all')).toEqual(expected)
  })

  it('should return undefined label for unknown key', () => {
    const value = 'unknown:key'

    // @ts-expect-error: This is for testing purposes.
    expect(composeHint(value)).toEqual({ key: 'unknown:key', label: undefined })
  })
})

describe('getFeedSiteUrl', () => {
  it('should return site URL from RSS feed with channel link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0"><channel><link>https://example.com</link></channel></rss>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from RSS feed with atom:link alternate', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><atom:link rel="alternate" href="https://example.com"/></channel></rss>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from RSS feed with atom:link without rel', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><atom:link href="https://example.com"/></channel></rss>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should prefer atom:link alternate over channel link in RSS', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><link>https://fallback.example.com</link><atom:link rel="alternate" href="https://preferred.example.com"/></channel></rss>',
    )
    const expected = 'https://preferred.example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from Atom feed with link without rel', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link href="https://example.com"/></feed>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from Atom feed with alternate link in another case', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="Alternate" href="https://example.com"/></feed>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from Atom feed with alternate link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="alternate" href="https://example.com"/></feed>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return undefined from Atom feed without alternate link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="self" href="https://example.com/feed.xml"/></feed>',
    )

    expect(getFeedSiteUrl(value)).toBeUndefined()
  })

  it('should return site URL from JSON Feed with home_page_url', () => {
    const value = parseFeed(
      JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Example',
        home_page_url: 'https://example.com',
        items: [],
      }),
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return undefined from JSON Feed without home_page_url', () => {
    const value = parseFeed(
      JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Example',
        items: [],
      }),
    )

    expect(getFeedSiteUrl(value)).toBeUndefined()
  })

  it('should return undefined from RSS feed without link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0"><channel><title>Example</title></channel></rss>',
    )

    expect(getFeedSiteUrl(value)).toBeUndefined()
  })

  it('should return site URL from RDF feed with channel link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/"><channel><title>Example</title><link>https://example.com</link></channel></rdf:RDF>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })
})
