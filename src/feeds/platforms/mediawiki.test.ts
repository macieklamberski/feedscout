import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { createReadLink } from '../../common/utils/links.js'
import { isMediawikiHtml, mediawikiHandler } from './mediawiki.js'

const pageUrl = 'https://example.com/wiki/Main_Page'
const rsdLink = '<link rel="EditURI" type="application/rsd+xml" href="/w/api.php?action=rsd">'

describe('isMediawikiHtml', () => {
  it('should return true for the RSD link to api.php', () => {
    expect(isMediawikiHtml(rsdLink, createReadLink(pageUrl, undefined))).toBe(true)
  })

  it('should return true for the RSD link spelled in uppercase', () => {
    const value = '<link rel="EditURI" type="application/rsd+xml" href="/w/API.php?ACTION=RSD">'

    expect(isMediawikiHtml(value, createReadLink(pageUrl, undefined))).toBe(true)
  })

  it('should match the EditURI rel in another case', () => {
    const value = '<link rel="edituri" type="application/rsd+xml" href="/w/API.php?ACTION=RSD">'

    expect(isMediawikiHtml(value, createReadLink(pageUrl, undefined))).toBe(true)
  })

  it('should return false for the WordPress RSD link', () => {
    const value = `
      <link
        rel="EditURI"
        type="application/rsd+xml"
        href="https://example.org/xmlrpc.php?rsd"
      >
    `

    expect(isMediawikiHtml(value)).toBe(false)
  })

  it('should return false for an RSD link without href', () => {
    expect(isMediawikiHtml('<link rel="EditURI" type="application/rsd+xml">')).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isMediawikiHtml('')).toBe(false)
  })
})

describe('mediawikiHandler', () => {
  describe('match', () => {
    it('should match a page carrying the RSD link to api.php', () => {
      const isMatch = mediawikiHandler.match('https://example.org/wiki/Main_Page', {
        content: rsdLink,
      })

      expect(isMatch).toBe(true)
    })

    it('should not match without content', () => {
      expect(mediawikiHandler.match('https://example.org/wiki/Main_Page')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for an RSD href that does not parse', () => {
      const content = rsdLink.replace('/w/api.php', 'https://exa mple.org/w/api.php')

      expect(mediawikiHandler.resolve('https://example.org/wiki/Atom', { content })).toHaveLength(0)
    })

    it('should return the history and recent changes feeds for an article', () => {
      const value = 'https://example.org/wiki/Atom_(web_standard)'
      const content = `
        ${rsdLink}
        <script>RLCONF={"wgCanonicalNamespace":"","wgNamespaceNumber":0,"wgPageName":"Atom_(web_standard)"};</script>
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/w/index.php?title=Atom_(web_standard)&action=history&feed=atom',
          hint: { key: 'mediawiki:history', label: 'Page history', format: 'atom' },
        },
        {
          uri: 'https://example.org/w/index.php?title=Special:RecentChanges&feed=atom',
          hint: { key: 'mediawiki:recent-changes', label: 'Recent changes', format: 'atom' },
        },
      ]

      expect(mediawikiHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the history feed of a page in a namespace', () => {
      const value = 'https://example.org/index.php?title=Help:Contents'
      const content = `
        <link rel="EditURI" type="application/rsd+xml" href="/api.php?action=rsd">
        <script>RLCONF={"wgCanonicalNamespace":"Help","wgNamespaceNumber":12,"wgPageName":"Help:Contents"};</script>
      `
      const expected: DiscoverUriEntry = {
        uri: 'https://example.org/index.php?title=Help:Contents&action=history&feed=atom',
        hint: { key: 'mediawiki:history', label: 'Page history', format: 'atom' },
      }

      expect(mediawikiHandler.resolve(value, { content })).toContainEqual(expected)
    })

    it('should decode escapes in the page name', () => {
      const value = 'https://example.org/wiki/AC/DC_%22Live%22'
      const content = `
        ${rsdLink}
        <script>RLCONF={"wgPageName":"AC\\/DC_\\"Live\\""};</script>
      `
      const expected: DiscoverUriEntry = {
        uri: 'https://example.org/w/index.php?title=AC/DC_%22Live%22&action=history&feed=atom',
        hint: { key: 'mediawiki:history', label: 'Page history', format: 'atom' },
      }

      expect(mediawikiHandler.resolve(value, { content })).toContainEqual(expected)
    })

    it('should return only the recent changes feed for a page name JSON refuses', () => {
      const value = 'https://example.org/wiki/Main_Page'
      const content = `
        ${rsdLink}
        <script>RLCONF={"wgPageName":"Main\\x_Page"};</script>
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/w/index.php?title=Special:RecentChanges&feed=atom',
          hint: { key: 'mediawiki:recent-changes', label: 'Recent changes', format: 'atom' },
        },
      ]

      expect(mediawikiHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return only the recent changes feed for a special page', () => {
      const value = 'https://example.org/wiki/Special:RecentChanges'
      const content = `
        ${rsdLink}
        <script>RLCONF={"wgCanonicalNamespace":"Special","wgNamespaceNumber":-1,"wgPageName":"Special:RecentChanges"};</script>
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/w/index.php?title=Special:RecentChanges&feed=atom',
          hint: { key: 'mediawiki:recent-changes', label: 'Recent changes', format: 'atom' },
        },
      ]

      expect(mediawikiHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return only the recent changes feed without a page name', () => {
      const value = 'https://example.org/wiki/Main_Page'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/w/index.php?title=Special:RecentChanges&feed=atom',
          hint: { key: 'mediawiki:recent-changes', label: 'Recent changes', format: 'atom' },
        },
      ]

      expect(mediawikiHandler.resolve(value, { content: rsdLink })).toEqual(expected)
    })

    it('should keep the page origin when the RSD link names another server', () => {
      const value = 'https://example.org/wiki/Main_Page'
      const content = `
        <link
          rel="EditURI"
          type="application/rsd+xml"
          href="//wiki.example.com/w/api.php?action=rsd"
        >
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/w/index.php?title=Special:RecentChanges&feed=atom',
          hint: { key: 'mediawiki:recent-changes', label: 'Recent changes', format: 'atom' },
        },
      ]

      expect(mediawikiHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return no feeds without the RSD link', () => {
      const entries = mediawikiHandler.resolve('https://example.org/wiki/Main_Page', {
        content: '',
      })

      expect(entries).toHaveLength(0)
    })
  })
})
