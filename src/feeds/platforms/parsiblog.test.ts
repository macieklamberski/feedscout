import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { parsiblogHandler } from './parsiblog.js'

describe('parsiblogHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'http://alice.parsiblog.com/'],
      [false, 'http://www.parsiblog.com/'],
      [true, 'http://alice.parsiblog.ir/'],
      [false, 'http://www.parsiblog.ir/'],
      [true, 'http://Alice.ParsiBlog.com/Posts/12/%d8%b3%d9%84%d8%a7%d9%85/'],
      [false, 'http://parsiblog.com/'],
      [false, 'http://x.alice.parsiblog.com/'],
      [false, 'http://x.alice.parsiblog.ir/'],
      [false, 'http://example.com/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(parsiblogHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Parsiblog', () => {
      expect(parsiblogHandler.resolve('http://example.com/', {})).toHaveLength(0)
    })

    it('should return RSS and Atom feeds over http for a blog page', () => {
      const value = 'https://Alice.ParsiBlog.com/Posts/12/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.parsiblog.com/rss/',
          hint: { key: 'parsiblog:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://alice.parsiblog.com/atom/',
          hint: { key: 'parsiblog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(parsiblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the parsiblog.com feeds for a parsiblog.ir blog page', () => {
      const value = 'http://alice.parsiblog.ir/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.parsiblog.com/rss/',
          hint: { key: 'parsiblog:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://alice.parsiblog.com/atom/',
          hint: { key: 'parsiblog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(parsiblogHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the rss feed under the magazine path', () => {
      const value = 'http://alice.parsiblog.com/Mag/RSS.aspx'
      const expected: DiscoverUriHint = { key: 'parsiblog:posts', label: 'Posts', format: 'rss' }

      expect(parsiblogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the atom feed on its .aspx path as itself', async () => {
      const value = 'http://alice.parsiblog.com/ATOM.aspx'
      const options = {
        ...defaultPlatformOptions,
        handlers: [parsiblogHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.parsiblog.com/ATOM.aspx',
          hint: { key: 'parsiblog:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
