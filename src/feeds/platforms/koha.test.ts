import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isKohaHtml, type KohaUrl, kohaHandler, parseKohaUrl } from './koha.js'

const kohaHtml = `
  <head>
    <meta name="generator" content="Koha 22.0522000" />
    <link rel="shortcut icon" href="/opac-tmpl/bootstrap/images/favicon.ico" type="image/x-icon" />
    <link href="/opac-tmpl/bootstrap/css/opac_22.0522000.css" type="text/css" rel="stylesheet">
  </head>
`
const otherHtml = `
  <head>
    <meta name="generator" content="WordPress 6.6.2" />
    <link rel="stylesheet" href="/wp-content/themes/twentytwentyfour/style.css" />
  </head>
`

describe('isKohaHtml', () => {
  it('should return true for the OPAC template asset path', () => {
    expect(isKohaHtml(kohaHtml)).toBe(true)
  })

  it('should return false for other software', () => {
    expect(isKohaHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isKohaHtml('')).toBe(false)
  })
})

describe('parseKohaUrl', () => {
  it('should return the query of a search page', () => {
    const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-search.pl?q=agua'
    const expected: KohaUrl = { kind: 'search', base: [], query: { q: 'agua' } }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should drop the count, paging, sort and format of a search page', () => {
    const value =
      'https://opac.iub.edu.bd/cgi-bin/koha/opac-search.pl?idx=kw&q=water&count=20&offset=20&sort_by=title_az&format=rss'
    const expected: KohaUrl = { kind: 'search', base: [], query: { idx: 'kw', q: 'water' } }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should read the query name in uppercase', () => {
    const value = 'https://example.com/cgi-bin/koha/opac-search.pl?Q=agua'
    const expected: KohaUrl = { kind: 'search', base: [], query: { Q: 'agua' } }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should drop the count, paging, sort and format names in uppercase', () => {
    const value =
      'https://example.com/cgi-bin/koha/opac-search.pl?q=water&COUNT=20&Offset=20&SORT_BY=title_az&Format=rss'
    const expected: KohaUrl = { kind: 'search', base: [], query: { q: 'water' } }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return the limits of a search page without a query', () => {
    const value =
      'https://biblioteca.termcat.cat/cgi-bin/koha/opac-search.pl?limit=su-to%3AInternet&limit=au%3ATERMCAT'
    const expected: KohaUrl = {
      kind: 'search',
      base: [],
      query: { limit: ['su-to:Internet', 'au:TERMCAT'] },
    }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return no base for an install printed with a doubled slash', () => {
    const value = 'https://opac.ulab.edu.bd//cgi-bin/koha/opac-search.pl?q=bangladesh'
    const expected: KohaUrl = { kind: 'search', base: [], query: { q: 'bangladesh' } }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return the shelf number of a list page', () => {
    const value =
      'https://library-search.nics.gov.uk/cgi-bin/koha/opac-shelves.pl?op=view&shelfnumber=309'
    const expected: KohaUrl = { kind: 'list', base: [], shelfNumber: '309' }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return the comments page', () => {
    const value = 'https://opac.northsouth.edu/cgi-bin/koha/opac-showreviews.pl'
    const expected: KohaUrl = { kind: 'comments', base: [] }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return an OPAC page for a search page without a query', () => {
    const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-search.pl?q=&idx=kw'
    const expected: KohaUrl = { kind: 'opac', base: [] }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return an OPAC page for the list of public lists', () => {
    const value = 'https://library-search.nics.gov.uk/cgi-bin/koha/opac-shelves.pl?op=list&public=1'
    const expected: KohaUrl = { kind: 'opac', base: [] }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return an OPAC page for a list page with a non-numeric shelf number', () => {
    const value =
      'https://library-search.nics.gov.uk/cgi-bin/koha/opac-shelves.pl?op=view&shelfnumber=abc'
    const expected: KohaUrl = { kind: 'opac', base: [] }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return an OPAC page for the OPAC home page', () => {
    const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-main.pl'
    const expected: KohaUrl = { kind: 'opac', base: [] }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return an OPAC page for a record page under a base path', () => {
    const value = 'https://example.edu/library/cgi-bin/koha/opac-detail.pl?biblionumber=1'
    const expected: KohaUrl = { kind: 'opac', base: ['library'] }

    expect(parseKohaUrl(value)).toEqual(expected)
  })

  it('should return undefined for a staff interface page', () => {
    const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/mainpage.pl'

    expect(parseKohaUrl(value)).toBeUndefined()
  })

  it('should return undefined for a page outside the scripts', () => {
    const value = 'https://biblioteca.unach.edu.ec/'

    expect(parseKohaUrl(value)).toBeUndefined()
  })

  it('should return undefined for an unparsable URL', () => {
    expect(parseKohaUrl('not-a-url')).toBeUndefined()
  })
})

describe('kohaHandler', () => {
  describe('match', () => {
    it('should match a Koha search page', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-search.pl?q=agua'

      expect(kohaHandler.match(value, { content: kohaHtml })).toBe(true)
    })

    it('should not match without content', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-search.pl?q=agua'

      expect(kohaHandler.match(value, {})).toBe(false)
    })

    it('should not match other software', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-search.pl?q=agua'

      expect(kohaHandler.match(value, { content: otherHtml })).toBe(false)
    })

    it('should match the OPAC home page', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-main.pl'

      expect(kohaHandler.match(value, { content: kohaHtml })).toBe(true)
    })

    it('should not match a staff interface page', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/mainpage.pl'

      expect(kohaHandler.match(value, { content: kohaHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the news feed for the OPAC home page', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-main.pl'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the news feed for a search page without a query', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-search.pl?q=&idx=kw'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://biblioteca.unach.edu.ec/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return an empty array for a staff interface page', () => {
      const value = 'https://biblioteca.unach.edu.ec/cgi-bin/koha/mainpage.pl'

      expect(kohaHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return the search feed for a search page', () => {
      const value =
        'https://opac.iub.edu.bd/cgi-bin/koha/opac-search.pl?idx=kw&q=water&sort_by=title_az'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: [
            'https://opac.iub.edu.bd/cgi-bin/koha/opac-search.pl?format=rss&count=50&sort_by=acqdate_dsc&idx=kw&q=water',
            'https://opac.iub.edu.bd/cgi-bin/koha/opac-search.pl?format=rss2&count=50&sort_by=acqdate_dsc&idx=kw&q=water',
          ],
          hint: { key: 'koha:search', label: 'Search' },
        },
        {
          uri: 'https://opac.iub.edu.bd/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the list feed for a list page', () => {
      const value =
        'https://library-search.nics.gov.uk/cgi-bin/koha/opac-shelves.pl?op=view&shelfnumber=309'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://library-search.nics.gov.uk/cgi-bin/koha/opac-shelves.pl?rss=1&op=view&shelfnumber=309',
          hint: { key: 'koha:list', label: 'List' },
        },
        {
          uri: 'https://library-search.nics.gov.uk/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should write one slash for a list page under an install printed with a doubled slash', () => {
      const value =
        'https://library.example.edu//cgi-bin/koha/opac-shelves.pl?op=view&shelfnumber=309'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://library.example.edu/cgi-bin/koha/opac-shelves.pl?rss=1&op=view&shelfnumber=309',
          hint: { key: 'koha:list', label: 'List' },
        },
        {
          uri: 'https://library.example.edu/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the comments feed under the base path of an install', () => {
      const value = 'http://library.example.edu/opac/cgi-bin/koha/opac-showreviews.pl'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://library.example.edu/opac/cgi-bin/koha/opac-showreviews.pl?format=rss',
          hint: { key: 'koha:comments', label: 'Recent comments' },
        },
        {
          uri: 'http://library.example.edu/opac/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the comments feed for the comments page', () => {
      const value = 'https://opac.northsouth.edu/cgi-bin/koha/opac-showreviews.pl'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://opac.northsouth.edu/cgi-bin/koha/opac-showreviews.pl?format=rss',
          hint: { key: 'koha:comments', label: 'Recent comments' },
        },
        {
          uri: 'https://opac.northsouth.edu/cgi-bin/koha/opac-news-rss.pl',
          hint: { key: 'koha:news', label: 'News' },
        },
      ]

      expect(kohaHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the search hint for an rss2 search feed', () => {
      const value =
        'https://example.kohacatalog.com/cgi-bin/koha/opac-search.pl?q=water&count=50&sort_by=acqdate_dsc&format=rss2'
      const expected: DiscoverUriHint = {
        key: 'koha:search',
        label: 'Search',
      }

      expect(kohaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an rss2 search feed as itself', async () => {
      const value =
        'https://example.kohacatalog.com/cgi-bin/koha/opac-search.pl?q=water&count=50&sort_by=acqdate_dsc&format=rss2'
      const options = {
        ...defaultPlatformOptions,
        handlers: [kohaHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'koha:search',
            label: 'Search',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
