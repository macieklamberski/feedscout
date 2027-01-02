import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { ResolveUrlFn } from '../types.js'
import { createReadLink } from './links.js'
import { getCookieNames, hasMarker, hasRowText, isRootOfPage, type PageMarkers } from './markers.js'

describe('getCookieNames', () => {
  it('should return every cookie name from a joined Set-Cookie value', () => {
    const value = new Headers()
    value.append('set-cookie', 'a_saltkey=x; expires=Fri, 23-Oct-2026 06:37:31 GMT; path=/')
    value.append('set-cookie', 'a_lastvisit=1; path=/')
    const expected = ['a_saltkey', 'a_lastvisit']

    expect(getCookieNames(value)).toEqual(expected)
  })

  it('should not return cookie attributes', () => {
    const value = new Headers({ 'set-cookie': 'session=abc; Path=/; Domain=example.com' })

    expect(getCookieNames(value)).toEqual(['session'])
  })

  it('should return an empty array without Set-Cookie', () => {
    expect(getCookieNames(new Headers())).toHaveLength(0)
  })
})

describe('isRootOfPage', () => {
  it('should return true for a root at the origin', () => {
    expect(isRootOfPage('https://example.com', 'https://example.com/a-post/')).toBe(true)
  })

  it('should return true for a root with a trailing slash', () => {
    expect(isRootOfPage('https://example.com/blog/', 'https://example.com/blog/a-post')).toBe(true)
  })

  it('should return true for the root itself', () => {
    expect(isRootOfPage('https://example.com/blog', 'https://example.com/blog')).toBe(true)
  })

  it('should return true across the www prefix', () => {
    expect(isRootOfPage('https://www.example.com/blog', 'https://example.com/blog/')).toBe(true)
  })

  it('should return false for a root on another host', () => {
    expect(isRootOfPage('https://cdn.example.net', 'https://example.com/a-post')).toBe(false)
  })

  it('should return false for a page outside the root', () => {
    expect(isRootOfPage('https://example.com/blog', 'https://example.com/shop/')).toBe(false)
  })

  it('should return false for a page sharing only a prefix of the root segment', () => {
    expect(isRootOfPage('https://example.com/blog', 'https://example.com/blogs/a-post')).toBe(false)
  })

  it('should return false for an invalid url', () => {
    expect(isRootOfPage('http://[example', 'https://example.com/')).toBe(false)
  })
})

describe('hasMarker', () => {
  const markers: PageMarkers = {
    html: (content) => content.includes('marker'),
    headers: (headers) => headers.has('x-marker'),
  }

  it('should return true when the markup carries the marker', () => {
    expect(hasMarker('<div class="marker"></div>', undefined, markers)).toBe(true)
  })

  it('should return true when the headers carry the marker', () => {
    const value = new Headers({ 'x-marker': '1' })

    expect(hasMarker(undefined, value, markers)).toBe(true)
  })

  it('should return false when neither carries the marker', () => {
    const value = new Headers({ 'x-other': '1' })

    expect(hasMarker('<div></div>', value, markers)).toBe(false)
  })

  it('should return false without content or headers', () => {
    expect(hasMarker(undefined, undefined, markers)).toBe(false)
  })

  it('should skip a check the platform has no marker for', () => {
    const value = new Headers({ 'x-marker': '1' })

    expect(hasMarker('<div class="marker"></div>', value, {})).toBe(false)
  })
})

describe('hasRowText', () => {
  const table = {
    rows: [
      { key: 'asset', main: '{scheme}://{host}{/base*}/user/themes{/tail*}' },
      {
        key: 'asset',
        main: '{scheme}://{host}/app/main.js',
        aliases: ['https://cdn.example.net/{file}'],
      },
      { key: 'site', main: '{scheme}://{host}{/tail*}' },
    ],
  }
  const readLink = createReadLink('https://example.com/blog/', undefined)

  it('should return true for a page that holds the fixed text of a row of the key', () => {
    const value = '<link href="/user/themes/quark/css/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(true)
  })

  it('should return true for fixed text written in another case', () => {
    const value = '<link href="/USER/THEMES/quark/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(true)
  })

  it('should return true for fixed text written with a run of slashes', () => {
    const value = '<link href="/user//themes/quark/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(true)
  })

  it('should return false for a page that holds the words of the fixed text apart', () => {
    const value = '<link href="/user/plugins/themes/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(false)
  })

  it('should return true for the fixed host of an alias', () => {
    const value = '<script src="https://CDN.example.net/app.js"></script>'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(true)
  })

  it('should return false for a page that holds none of the fixed text', () => {
    const value = '<link href="/assets/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(false)
  })

  it('should return true for a key whose row writes no fixed text', () => {
    const value = '<link href="/assets/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'site')).toBe(true)
  })

  it('should return true for a key with no rows', () => {
    const value = '<link href="/assets/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'missing')).toBe(true)
  })

  it('should return true for a link a url hook rewrites into a url of the key', () => {
    const value = '<link href="/assets/site.css" rel="stylesheet">'
    const rewriteLink: ResolveUrlFn = () => {
      return 'https://example.com/user/themes/quark/site.css'
    }

    const rewritingReadLink = createReadLink('https://example.com/', rewriteLink)

    expect(hasRowText(value, rewritingReadLink, table, 'asset')).toBe(true)
  })

  it('should return false for fixed text outside a link', () => {
    const value = '<p>Files live in /user/themes/quark.</p><link href="/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(false)
  })

  it('should return true for fixed text written with a percent escape', () => {
    const value = '<link href="/user/%74hemes/quark/site.css" rel="stylesheet">'

    expect(hasRowText(value, readLink, table, 'asset')).toBe(true)
  })

  it('should read each link of a page once for every key tested', () => {
    const value = '<link href="/assets/site.css" rel="stylesheet"><script src="/app.js"></script>'
    const values: Array<string> = []
    const recordLink: ResolveUrlFn = (url, base) => {
      values.push(url)

      return resolveUrl(url, base)
    }
    const recordingReadLink = createReadLink('https://example.com/', recordLink)

    hasRowText(value, recordingReadLink, table, 'asset')
    hasRowText(value, recordingReadLink, table, 'asset')

    expect(values).toEqual(['/assets/site.css', '/app.js'])
  })

  it('should return false for no content', () => {
    expect(hasRowText(undefined, readLink, table, 'asset')).toBe(false)
  })
})
