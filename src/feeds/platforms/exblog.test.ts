import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { exblogHandler } from './exblog.js'

describe('exblogHandler', () => {
  describe('match', () => {
    it('should match Exblog URLs', () => {
      expect(exblogHandler.match('https://example.exblog.jp', {})).toBe(true)
    })

    it('should not match the portal', () => {
      expect(exblogHandler.match('https://www.exblog.jp/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return RSS and Atom feeds for blog', () => {
      const value = 'https://example.exblog.jp'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.exblog.jp/index.xml',
          hint: { key: 'exblog:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.exblog.jp/atom.xml',
          hint: { key: 'exblog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(exblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return category feeds for category page', () => {
      const value = 'https://example.exblog.jp/i2'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.exblog.jp/i2/index.xml',
          hint: { key: 'exblog:category', label: 'Category', format: 'rss' },
        },
        {
          uri: 'https://example.exblog.jp/i2/atom.xml',
          hint: { key: 'exblog:category', label: 'Category', format: 'atom' },
        },
        {
          uri: 'https://example.exblog.jp/index.xml',
          hint: { key: 'exblog:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.exblog.jp/atom.xml',
          hint: { key: 'exblog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(exblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the scheme of an HTTP blog page', () => {
      const value = 'http://example.exblog.jp/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.exblog.jp/index.xml',
          hint: { key: 'exblog:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://example.exblog.jp/atom.xml',
          hint: { key: 'exblog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(exblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for the portal', () => {
      expect(exblogHandler.resolve('https://www.exblog.jp/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the category hint for an Atom category feed', () => {
      const value = 'https://example.exblog.jp/i12/atom.xml'
      const expected: DiscoverUriHint = {
        key: 'exblog:category',
        label: 'Category',
        format: 'atom',
      }

      expect(exblogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an Atom category feed over http as itself', async () => {
      const value = 'http://example.exblog.jp/i12/atom.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [exblogHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'exblog:category', label: 'Category', format: 'atom' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
