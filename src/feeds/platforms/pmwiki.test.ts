import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { isPmwikiHtml, pmwikiHandler } from './pmwiki.js'

const pmwikiHtml = `
  <head>
    <title>Example Wiki | Main / HomePage</title>
    <!--HTMLHeader-->
  </head>
`
const otherHtml = `
  <html>
    <head>
      <meta
        name="generator"
        content="MediaWiki"
      >
    </head>
  </html>
`

describe('isPmwikiHtml', () => {
  it('should return true for the header directive comment', () => {
    expect(isPmwikiHtml(pmwikiHtml)).toBe(true)
  })

  it('should return false for other wiki software', () => {
    expect(isPmwikiHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isPmwikiHtml('')).toBe(false)
  })
})

describe('pmwikiHandler', () => {
  describe('match', () => {
    it('should match a PmWiki page', () => {
      const isMatch = pmwikiHandler.match('https://example.com/Main/HomePage', {
        content: pmwikiHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should not match without content', () => {
      expect(pmwikiHandler.match('https://example.com/Main/HomePage', {})).toBe(false)
    })

    it('should not match other wiki software', () => {
      expect(pmwikiHandler.match('https://example.com/Main/HomePage', { content: otherHtml })).toBe(
        false,
      )
    })
  })

  describe('resolve', () => {
    it('should return the site feeds under a script path without a page', () => {
      const value = 'https://example.com/wiki/pmwiki.php'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/wiki/pmwiki.php?n=Site.AllRecentChanges&action=rss',
          hint: { key: 'pmwiki:site-changes', label: 'Site changes', format: 'rss' },
        },
        {
          uri: 'https://example.com/wiki/pmwiki.php?n=Site.AllRecentChanges&action=atom',
          hint: { key: 'pmwiki:site-changes', label: 'Site changes', format: 'atom' },
        },
      ]

      expect(pmwikiHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a URL that does not parse', () => {
      expect(pmwikiHandler.resolve('not-a-url', {})).toHaveLength(0)
    })

    it('should return the group and site feeds for a page', () => {
      const value = 'https://example.com/wiki/Cookbook/WebFeeds'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/wiki?n=Cookbook.RecentChanges&action=rss',
          hint: { key: 'pmwiki:group-changes', label: 'Group changes', format: 'rss' },
        },
        {
          uri: 'https://example.com/wiki?n=Cookbook.RecentChanges&action=atom',
          hint: { key: 'pmwiki:group-changes', label: 'Group changes', format: 'atom' },
        },
        {
          uri: 'https://example.com/wiki?n=Site.AllRecentChanges&action=rss',
          hint: { key: 'pmwiki:site-changes', label: 'Site changes', format: 'rss' },
        },
        {
          uri: 'https://example.com/wiki?n=Site.AllRecentChanges&action=atom',
          hint: { key: 'pmwiki:site-changes', label: 'Site changes', format: 'atom' },
        },
      ]

      expect(pmwikiHandler.resolve(value, {})).toEqual(expected)
    })
  })
})
