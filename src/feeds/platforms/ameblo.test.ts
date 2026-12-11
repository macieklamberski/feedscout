import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { amebloHandler } from './ameblo.js'

describe('amebloHandler', () => {
  describe('match', () => {
    it('should match a blog URL', () => {
      expect(amebloHandler.match('https://ameblo.jp/shibuya', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(amebloHandler.match('https://example.com', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return RSS 2.0, Atom, and RDF feeds for blog', () => {
      const value = 'https://ameblo.jp/shibuya'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://rssblog.ameba.jp/shibuya/rss20.xml',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://rssblog.ameba.jp/shibuya/atom.xml',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://rssblog.ameba.jp/shibuya/rss.html',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(amebloHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://ameblo.jp/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://rssblog.ameba.jp/c+plus/rss20.xml',
        hint: { key: 'ameblo:posts', label: 'Posts', format: 'rss' },
      }
      const [postsFeed] = await amebloHandler.resolve(value, {})

      expect(postsFeed).toEqual(expected)
    })

    it('should return the feeds of the blog a reblog card names', () => {
      const value = 'https://ameblo.jp/s/embed/reblog-card/alice/entry-12345678901.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://rssblog.ameba.jp/alice/rss20.xml',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://rssblog.ameba.jp/alice/atom.xml',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://rssblog.ameba.jp/alice/rss.html',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(amebloHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return https feeds for an http blog page', () => {
      const value = 'http://ameblo.jp/shibuya'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://rssblog.ameba.jp/shibuya/rss20.xml',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://rssblog.ameba.jp/shibuya/atom.xml',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://rssblog.ameba.jp/shibuya/rss.html',
          hint: { key: 'ameblo:posts', label: 'Posts', format: 'rdf' },
        },
      ]

      expect(amebloHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array when the URL names no blog', () => {
      expect(amebloHandler.resolve('https://ameblo.jp/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for an RSS 2.0 feed', () => {
      const value = 'https://ameblo.jp/bob6262/rss20.xml'
      const expected: DiscoverUriHint = { key: 'ameblo:posts', label: 'Posts', format: 'rss' }

      expect(amebloHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an RSS 2.0 feed on ameblo.jp as itself', async () => {
      const value = 'https://ameblo.jp/bob6262/rss20.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [amebloHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'ameblo:posts', label: 'Posts', format: 'rss' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
