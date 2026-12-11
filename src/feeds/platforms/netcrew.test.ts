import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { isNetcrewHtml, netcrewHandler } from './netcrew.js'

const pageUrl = 'https://example.com/'
const netcrewHtml = `
  <head>
    <style>
      @import url("/ssi/css/nw-page-top.css");
    </style>
    <link rel=stylesheet media=print href="/ssi/css/print.css">
    <script src="/ssi/js/escapeurl.js"></script>
    <script src="/ssi/js/search-trend.js"></script>
  </head>
`
const scriptsOnlyHtml = '<script src="/ssi/js/menu.js"></script>'
// Constructed: templates whose script or style path sits under another directory.
const nestedScriptHtml = `
  <script src="https://cdn.example.com/site/.element/ssi/js/1.3/main.js"></script>
  <link href="/ssi/css/common.css">
`
const nestedStyleHtml = `
  <script src="/ssi/js/main.js"></script>
  <link href="https://cdn.example.com/site/.element/ssi/css/1.3/common.css">
`
const otherHtml = `
  <head>
    <link
      rel="stylesheet"
      href="/shared/style/default.css"
    >
    <script src="/shared/js/common.js"></script>
  </head>
`

describe('isNetcrewHtml', () => {
  it('should return true for the template script and style paths', () => {
    expect(isNetcrewHtml(netcrewHtml, pageUrl)).toBe(true)
  })

  it('should return true for a search script with a version query', () => {
    const value = `
      <link rel="stylesheet" href="/ssi/css/top.css">
      <script src="/ssi/js/search-trend.js?20240307am0900"></script>
    `

    expect(isNetcrewHtml(value, pageUrl)).toBe(true)
  })

  it('should return false for another script under the template path', () => {
    const value = '<script src="/ssi/js/common.js"></script><link href="/ssi/css/top.css">'

    expect(isNetcrewHtml(value, pageUrl)).toBe(false)
  })

  it('should return false for the script path alone', () => {
    expect(isNetcrewHtml(scriptsOnlyHtml, pageUrl)).toBe(false)
  })

  it('should return false for a script path nested under another directory', () => {
    expect(isNetcrewHtml(nestedScriptHtml, pageUrl)).toBe(false)
  })

  it('should return false for a style path nested under another directory', () => {
    expect(isNetcrewHtml(nestedStyleHtml, pageUrl)).toBe(false)
  })

  it('should return true for a template that imports its styles', () => {
    const value = `
      <style>@import url("/ssi/css/top.css");</style>
      <script src="/ssi/js/search-trend.js"></script>
    `

    expect(isNetcrewHtml(value, pageUrl)).toBe(true)
  })

  it('should return false for the template paths outside asset elements', () => {
    const value = '<p>Scripts go in "/ssi/js/" and styles in "/ssi/css/".</p>'

    expect(isNetcrewHtml(value, pageUrl)).toBe(false)
  })

  it('should return false for another CMS', () => {
    expect(isNetcrewHtml(otherHtml, pageUrl)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isNetcrewHtml('', pageUrl)).toBe(false)
  })
})

describe('netcrewHandler', () => {
  describe('match', () => {
    it('should match a NetCrew CMS home page', () => {
      expect(netcrewHandler.match('https://example.com/', { content: netcrewHtml })).toBe(true)
    })

    it('should not match a NetCrew CMS section page', () => {
      expect(netcrewHandler.match('https://example.com/life/1/7/', { content: netcrewHtml })).toBe(
        false,
      )
    })

    it('should match the index file', () => {
      expect(netcrewHandler.match('https://example.com/index.html', { content: netcrewHtml })).toBe(
        true,
      )
    })

    it('should not match an article page', () => {
      const isMatch = netcrewHandler.match('https://example.com/site/news/1234.html', {
        content: netcrewHtml,
      })

      expect(isMatch).toBe(false)
    })

    it('should not match without content', () => {
      expect(netcrewHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should not match another CMS', () => {
      expect(netcrewHandler.match('https://example.com/', { content: otherHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the site updates feed for the home page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: ['https://example.com/rss/10/list1.xml', 'https://example.com/rss/20/list1.xml'],
          hint: { key: 'netcrew:updates', label: 'Site updates' },
        },
      ]

      expect(netcrewHandler.resolve('https://example.com/', {})).toEqual(expected)
    })

    it('should return empty array for a section page', () => {
      expect(netcrewHandler.resolve('https://example.com/soshiki/12/', {})).toHaveLength(0)
    })
  })
})
