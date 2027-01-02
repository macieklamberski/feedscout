import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { createReadLink } from '../../common/utils/links.js'
import { gravHandler, isGravHtml } from './grav.js'

const gravHtml = '<meta name="generator" content="GravCMS" />'
const pageUrl = 'https://example.com/blog/post'
const gravityFormsHtml = '<meta name="generator" content="Gravity Forms 2.9">'

describe('isGravHtml', () => {
  it('should return true for the Grav generator meta tag', () => {
    expect(isGravHtml(gravHtml)).toBe(true)
  })

  it('should return true for a theme asset path', () => {
    const value = '<link href="/user/themes/quark/css/theme.css">'

    expect(isGravHtml(value, createReadLink(pageUrl, undefined))).toBe(true)
  })

  it('should return true for a plugin script under a sub-path', () => {
    const value = '<script src="/site/user/plugins/search/js/search.js"></script>'

    expect(isGravHtml(value, createReadLink(pageUrl, undefined))).toBe(true)
  })

  it('should return true for a theme asset path with a dot segment', () => {
    const value = '<link href="https://example.com/user/./themes/quark/css/theme.css">'

    expect(isGravHtml(value)).toBe(true)
  })

  it('should return true for a theme asset path with a parent segment', () => {
    const value = '<link href="https://example.com/user/quark/../themes/quark/css/theme.css">'

    expect(isGravHtml(value)).toBe(true)
  })

  it('should return true for a theme asset path with an encoded dot segment', () => {
    const value = '<link href="https://example.com/user/%2e/themes/quark/css/theme.css">'

    expect(isGravHtml(value)).toBe(true)
  })

  it('should return false for the theme path in prose', () => {
    const value = '<p>Drop the folder into /user/themes/ and enable it.</p>'

    expect(isGravHtml(value)).toBe(false)
  })

  it('should return false for Gravity Forms', () => {
    expect(isGravHtml(gravityFormsHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isGravHtml('')).toBe(false)
  })
})

describe('gravHandler', () => {
  describe('match', () => {
    it('should match a Grav page', () => {
      expect(gravHandler.match('https://example.com/blog', { content: gravHtml })).toBe(true)
    })

    it('should not match a page running Gravity Forms', () => {
      expect(gravHandler.match('https://example.com/blog', { content: gravityFormsHtml })).toBe(
        false,
      )
    })

    it('should match a site without the generator by its session cookie', () => {
      const value = 'https://example.com/blog'
      const headers = new Headers({ 'set-cookie': 'grav-site-9a6a5fc=abc; path=/' })

      expect(gravHandler.match(value, { content: '<html></html>', headers })).toBe(true)
    })

    it('should not match without content', () => {
      expect(gravHandler.match('https://example.com/blog')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a page path as the page writes it', async () => {
      const value = 'https://example.com/blog/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/blog/c+plus.rss',
        hint: { key: 'grav:page', label: 'Page', format: 'rss' },
      }
      const [pagePathFeed] = await gravHandler.resolve(value)

      expect(pagePathFeed).toEqual(expected)
    })

    it('should return empty array for a URL that does not parse', () => {
      expect(gravHandler.resolve('not-a-url')).toHaveLength(0)
    })

    it('should return the page feeds', () => {
      const value = 'https://example.com/blog'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/blog.rss',
          hint: { key: 'grav:page', label: 'Page', format: 'rss' },
        },
        {
          uri: 'https://example.com/blog.atom',
          hint: { key: 'grav:page', label: 'Page', format: 'atom' },
        },
      ]

      expect(gravHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the host of the site root', () => {
      const value = 'https://example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/.rss',
          hint: { key: 'grav:page', label: 'Page', format: 'rss' },
        },
        {
          uri: 'https://example.com/.atom',
          hint: { key: 'grav:page', label: 'Page', format: 'atom' },
        },
      ]

      expect(gravHandler.resolve(value)).toEqual(expected)
    })
  })
})
