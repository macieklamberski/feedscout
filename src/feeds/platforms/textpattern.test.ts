import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import {
  getTextpatternPage,
  isTextpatternHtml,
  type TextpatternPage,
  textpatternHandler,
} from './textpattern.js'

const textpatternHtml = '<meta name="generator" content="Textpattern CMS">'
const otherHtml = '<meta name="generator" content="WordPress 6.4">'

const reservedRouteUrls = [
  'https://example.com/category',
  'https://example.com/author/',
  'https://example.com/file_download',
]

describe('isTextpatternHtml', () => {
  it('should return true for the Textpattern generator meta tag', () => {
    expect(isTextpatternHtml(textpatternHtml)).toBe(true)
  })

  it('should return false for another generator', () => {
    expect(isTextpatternHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isTextpatternHtml('')).toBe(false)
  })
})

describe('getTextpatternPage', () => {
  it('should return the site root a feed link names', () => {
    const value = 'https://example.com/blog/articles/1/hello'
    const content = `
      <link
        rel="alternate"
        type="application/rss+xml"
        href="https://example.com/blog/rss/"
      >
    `
    const expected: TextpatternPage = {
      kind: 'section',
      siteUrl: 'https://example.com/blog',
      section: 'articles',
    }

    expect(getTextpatternPage(value, content)).toEqual(expected)
  })

  it('should return the origin without content', () => {
    const value = 'https://example.com/blog/articles/1/hello'
    const expected: TextpatternPage = {
      kind: 'section',
      siteUrl: 'https://example.com',
      section: 'blog',
    }

    expect(getTextpatternPage(value, undefined)).toEqual(expected)
  })

  it('should return the origin for a feed link of a site the page is not under', () => {
    const value = 'https://example.com/articles/1/hello'
    const content = `
      <link rel="stylesheet" href="https://example.com/css/default.css">
      <link
        rel="alternate"
        type="application/rss+xml"
        href="https://example.com/blog/rss"
      >
    `
    const expected: TextpatternPage = {
      kind: 'section',
      siteUrl: 'https://example.com',
      section: 'articles',
    }

    expect(getTextpatternPage(value, content)).toEqual(expected)
  })

  it('should return the origin for a feed link on another host', () => {
    const value = 'https://example.com/articles/1/hello'
    const content = `
      <link
        rel="alternate"
        type="application/rss+xml"
        href="https://example.org/blog/rss"
      >
    `
    const expected: TextpatternPage = {
      kind: 'section',
      siteUrl: 'https://example.com',
      section: 'articles',
    }

    expect(getTextpatternPage(value, content)).toEqual(expected)
  })

  it('should return the site for the home page', () => {
    const expected: TextpatternPage = { kind: 'site', siteUrl: 'https://example.com' }

    expect(getTextpatternPage('https://example.com/', undefined)).toEqual(expected)
  })

  it('should return the category for a category page', () => {
    const value = 'https://example.com/category/News%20Items/'
    const expected: TextpatternPage = {
      kind: 'category',
      siteUrl: 'https://example.com',
      category: 'News Items',
    }

    expect(getTextpatternPage(value, undefined)).toEqual(expected)
  })

  it('should return the category a messy URL names', () => {
    const value = 'https://example.com/index.php?c=news'
    const expected: TextpatternPage = {
      kind: 'category',
      siteUrl: 'https://example.com',
      category: 'news',
    }

    expect(getTextpatternPage(value, undefined)).toEqual(expected)
  })

  it('should return the section a messy URL names', () => {
    const value = 'https://example.com/index.php?s=articles'
    const expected: TextpatternPage = {
      kind: 'section',
      siteUrl: 'https://example.com',
      section: 'articles',
    }

    expect(getTextpatternPage(value, undefined)).toEqual(expected)
  })

  it('should return the site for an author page', () => {
    const expected: TextpatternPage = { kind: 'site', siteUrl: 'https://example.com' }

    expect(getTextpatternPage('https://example.com/author/alice/', undefined)).toEqual(expected)
  })

  it.each(reservedRouteUrls)('should return the site for the bare reserved route %s', (value) => {
    const expected: TextpatternPage = { kind: 'site', siteUrl: 'https://example.com' }

    expect(getTextpatternPage(value, undefined)).toEqual(expected)
  })

  it('should return undefined for a url that does not parse', () => {
    const value = 'not a url'

    expect(getTextpatternPage(value, undefined)).toBeUndefined()
  })
})

describe('textpatternHandler', () => {
  describe('match', () => {
    it('should match a Textpattern page', () => {
      expect(textpatternHandler.match('https://example.com/article/1', textpatternHtml)).toBe(true)
    })

    it('should not match without content', () => {
      expect(textpatternHandler.match('https://example.com/')).toBe(false)
    })

    it('should not match another platform', () => {
      expect(textpatternHandler.match('https://example.com/', otherHtml)).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the RSS and Atom feeds for the home page', () => {
      const value = 'https://example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/rss',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/atom',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(textpatternHandler.resolve(value)).toEqual(expected)
    })

    it('should return the section feeds before the site feeds for a page in a section', () => {
      const value = 'https://example.com/articles/1/hello'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/rss?section=articles',
          hint: { key: 'textpattern:section', label: 'Section', format: 'rss' },
        },
        {
          uri: 'https://example.com/atom?section=articles',
          hint: { key: 'textpattern:section', label: 'Section', format: 'atom' },
        },
        {
          uri: 'https://example.com/rss',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/atom',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(textpatternHandler.resolve(value)).toEqual(expected)
    })

    it('should return the category feeds before the site feeds for a category page', () => {
      const value = 'https://example.com/category/news/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/rss?category=news',
          hint: { key: 'textpattern:category', label: 'Category', format: 'rss' },
        },
        {
          uri: 'https://example.com/atom?category=news',
          hint: { key: 'textpattern:category', label: 'Category', format: 'atom' },
        },
        {
          uri: 'https://example.com/rss',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/atom',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(textpatternHandler.resolve(value)).toEqual(expected)
    })

    it('should return the feeds of a site under a sub-path', () => {
      const value = 'https://example.com/blog/'
      const content = `
        <link
          rel="alternate"
          type="application/rss+xml"
          href="https://example.com/blog/rss/"
        >
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/blog/rss',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/blog/atom',
          hint: { key: 'textpattern:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(textpatternHandler.resolve(value, content)).toEqual(expected)
    })

    it('should return empty array for a url that does not parse', () => {
      const value = 'not a url'

      expect(textpatternHandler.resolve(value)).toEqual([])
    })
  })
})
