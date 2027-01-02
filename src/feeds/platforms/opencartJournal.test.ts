import { describe, expect, it } from 'bun:test'
import { isHostOf, resolveUrl } from 'trousse'
import type { DiscoverUriEntry, ResolveUrlFn } from '../../common/types.js'
import { createReadLink, getReadLink } from '../../common/utils/links.js'
import {
  getOpencartJournalPage,
  isOpencartJournalHtml,
  type OpencartJournalPage,
  opencartJournalHandler,
} from './opencartJournal.js'

const journal3Html = `
  <html
    dir="ltr"
    lang="en"
    class="desktop oc30 is-guest store-0 skin-1 route-common-home layout-1"
    data-jv="3.0.44"
    data-ov="3.0.3.2"
  >
    <head>
      <base href="https://example.com/" />
      <link href="catalog/view/theme/journal3/stylesheet/style.css?v=3.0.44" rel="stylesheet">
    </head>
  </html>
`
const journal2Html = `
  <html
    dir="ltr"
    lang="en"
    class="webkit chrome journal-desktop is-guest skin-5 home-page route-common-home oc2"
    data-j2v="2.16.8.1"
  >
    <head>
      <base href="https://example.com/" />
    </head>
  </html>
`
const subPathHtml = `
  <html
    lang="en"
    data-jv="3.1.4"
    data-ov="3.0.3.6"
  >
    <head>
      <base href="https://example.com/shop/" />
    </head>
  </html>
`
const noBaseHtml = `
  <html
    lang="en"
    data-jv="3.0.37"
    data-ov="3.0.2.0"
  >
    <head></head>
  </html>
`
const emptyBaseHtml = `
  <html data-j2v="2.7.6">
    <head><base href="" /></head>
  </html>
`
const targetBaseHtml = `
  <html data-j2v="2.7.6">
    <head><base target="_blank" /></head>
  </html>
`
const unparsableBaseHtml = `
  <html
    lang="en"
    data-jv="3.0.37"
    data-ov="3.0.2.0"
  >
    <head>
      <base href="http://[" />
    </head>
  </html>
`
const formFieldHtml = `
  <html lang="en">
    <body>
      <input
        name="username"
        type="text"
        data-jv="required"
      >
    </body>
  </html>
`
const defaultThemeHtml = `
  <html
    dir="ltr"
    lang="en"
  >
    <head>
      <base href="https://example.com/" />
      <link href="catalog/view/theme/default/stylesheet/stylesheet.css" rel="stylesheet">
    </head>
  </html>
`

describe('isOpencartJournalHtml', () => {
  it('should return true for the Journal 3 version attribute', () => {
    expect(isOpencartJournalHtml(journal3Html)).toBe(true)
  })

  it('should return true for the Journal 2 version attribute', () => {
    expect(isOpencartJournalHtml(journal2Html)).toBe(true)
  })

  it('should return false for the version attribute on a form field', () => {
    expect(isOpencartJournalHtml(formFieldHtml)).toBe(false)
  })

  it('should return false for the default OpenCart theme', () => {
    expect(isOpencartJournalHtml(defaultThemeHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isOpencartJournalHtml('')).toBe(false)
  })
})

describe('getOpencartJournalPage', () => {
  it('should return the directory of the page for an empty base', () => {
    const value = 'https://example.com/shop/index.php?route=product/product&product_id=1'
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: ['shop'] },
      version: 'journal2',
    }

    expect(getOpencartJournalPage(value, emptyBaseHtml)).toEqual(expected)
  })

  it('should return the origin for a base without an href', () => {
    const value = 'https://example.com/shop/index.php?route=product/product&product_id=1'
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [] },
      version: 'journal2',
    }

    expect(getOpencartJournalPage(value, targetBaseHtml)).toEqual(expected)
  })

  it('should return the store of a Journal 3 page', () => {
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/', journal3Html)).toEqual(expected)
  })

  it('should return the store of a Journal 2 page', () => {
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [] },
      version: 'journal2',
    }

    expect(getOpencartJournalPage('https://example.com/', journal2Html)).toEqual(expected)
  })

  it('should return the base of a store under a sub-path', () => {
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: ['shop'] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/shop/', subPathHtml)).toEqual(expected)
  })

  it('should read a long base folder in linear time', () => {
    const folder = 'a'.repeat(200_000)
    const value = subPathHtml.replace('/shop/', `/${folder}/`)
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [folder] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/', value)).toEqual(expected)
  })

  it('should read the store from the base when the page sits deeper in it', () => {
    const value = 'https://example.com/shop/product/x'
    const readLink = createReadLink(value, undefined)
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: ['shop'] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage(value, subPathHtml, readLink)).toEqual(expected)
  })

  it('should leave out the file, query and fragment of the base', () => {
    const value = subPathHtml.replace('/shop/', '/shop/index.php?route=common/home#top')
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: ['shop'] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/', value)).toEqual(expected)
  })

  it('should return the origin for a page without a base', () => {
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/blog', noBaseHtml)).toEqual(expected)
  })

  it('should return the origin for an unparsable base', () => {
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/blog', unparsableBaseHtml)).toEqual(expected)
  })

  it('should return undefined for the default OpenCart theme', () => {
    expect(getOpencartJournalPage('https://example.com/', defaultThemeHtml)).toBeUndefined()
  })

  it('should return undefined without content', () => {
    expect(getOpencartJournalPage('https://example.com/', undefined)).toBeUndefined()
  })

  it('should return undefined for a url and a base href that do not parse', () => {
    expect(getOpencartJournalPage('http://[', unparsableBaseHtml)).toBeUndefined()
  })

  it('should return the origin for a base href the url hooks refuse', () => {
    const value = journal3Html.replace('https://example.com/', 'mailto:shop@example.com')
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: [] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage('https://example.com/', value)).toEqual(expected)
  })

  it('should return the base of a relative base href whose own folder the url hooks refuse', () => {
    const value = 'https://example.com/index.php?route=common/home'
    const content = journal3Html.replace('https://example.com/', 'shop/')
    const resolveUrlFn: ResolveUrlFn = (link, baseUrl) => {
      const resolved = resolveUrl(link, baseUrl)

      if (resolved?.startsWith('https://example.com/shop/shop/')) {
        return
      }

      return resolved
    }
    const readLink = getReadLink(value, { content, resolveUrlFn })
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: ['shop'] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage(value, content, readLink)).toEqual(expected)
  })

  it('should return the base of a store under a sub-path for a reader without the base flag', () => {
    const value = 'https://example.com/shop/index.php?route=product/category'
    const readLink = createReadLink(value, undefined)
    const expected: OpencartJournalPage = {
      kind: 'store',
      site: { scheme: 'https', host: 'example.com', base: ['shop'] },
      version: 'journal3',
    }

    expect(getOpencartJournalPage(value, subPathHtml, readLink)).toEqual(expected)
  })
})

describe('opencartJournalHandler', () => {
  describe('match', () => {
    it('should match a Journal store page', () => {
      expect(opencartJournalHandler.match('https://example.com/', { content: journal3Html })).toBe(
        true,
      )
    })

    it('should not match without content', () => {
      expect(opencartJournalHandler.match('https://example.com/')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array without content', () => {
      expect(opencartJournalHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return only the slash route of a Journal 3 store on OpenCart 3', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/shop/index.php?route=journal3/blog/feed',
          hint: { key: 'opencart-journal:blog', label: 'Blog', format: 'rss' },
        },
      ]

      const entries = opencartJournalHandler.resolve('https://example.com/shop/', {
        content: subPathHtml,
      })

      expect(entries).toEqual(expected)
    })

    it('should return only the dot route of a Journal 3 store on OpenCart 4', () => {
      const value = journal3Html.replace('data-ov="3.0.3.2"', 'data-ov="4.1.0.3"')
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/index.php?route=journal3/blog.feed',
          hint: { key: 'opencart-journal:blog', label: 'Blog', format: 'rss' },
        },
      ]

      const entries = opencartJournalHandler.resolve('https://example.com/', { content: value })

      expect(entries).toEqual(expected)
    })

    it('should return both routes of a Journal 3 store without an OpenCart version', () => {
      const value = journal3Html.replace('data-ov="3.0.3.2"', '')
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: [
            'https://example.com/index.php?route=journal3/blog/feed',
            'https://example.com/index.php?route=journal3/blog.feed',
          ],
          hint: { key: 'opencart-journal:blog', label: 'Blog', format: 'rss' },
        },
      ]

      const entries = opencartJournalHandler.resolve('https://example.com/', { content: value })

      expect(entries).toEqual(expected)
    })

    it('should return the blog feed of a Journal 2 store', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/index.php?route=journal2/blog/feed',
          hint: { key: 'opencart-journal:blog', label: 'Blog', format: 'rss' },
        },
      ]

      const entries = opencartJournalHandler.resolve('https://example.com/', {
        content: journal2Html,
      })

      expect(entries).toEqual(expected)
    })

    it('should return the blog feed at the origin for a base resolveUrlFn refuses', () => {
      const value = journal2Html.replace('https://example.com/', 'https://static.example.net/')
      const resolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        const resolved = resolveUrl(url, baseUrl)

        if (resolved && isHostOf(resolved, ['static.example.net'])) {
          return
        }

        return resolved
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/index.php?route=journal2/blog/feed',
          hint: { key: 'opencart-journal:blog', label: 'Blog', format: 'rss' },
        },
      ]

      const entries = opencartJournalHandler.resolve('https://example.com/category/shoes/', {
        content: value,
        resolveUrlFn,
      })

      expect(entries).toEqual(expected)
    })

    // `index.php` reads as a dotted host, so a repair that adds a scheme names a site of that name.
    it('should return empty array for a relative base href read with no base url', () => {
      const value = journal3Html.replace('https://example.com/', 'index.php/')
      const readLink = createReadLink(undefined, undefined)

      expect(opencartJournalHandler.resolve('', { content: value, readLink })).toHaveLength(0)
    })
  })
})
