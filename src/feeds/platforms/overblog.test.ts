import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { overblogHandler } from './overblog.js'

describe('overblogHandler', () => {
  describe('match', () => {
    const blogUrls: Array<string> = [
      'https://alice.over-blog.com/',
      'https://alice.over-blog.com/2014/02/meuble-cuisine.html',
      'https://alice.over-blog.ch/',
      'https://alice.over-blog.de/',
      'https://alice.over-blog.es/',
      'https://alice.over-blog.fr/',
      'https://alice.over-blog.info/',
      'https://alice.over-blog.it/',
      'https://alice.over-blog.net/',
      'https://alice.over-blog.org/',
      'https://alice.over.blog/',
      'https://alice.overblog.com/',
      'https://alice.overblog.fr/',
      'https://admin.over-blog.fr/',
      'https://www.alice.over-blog.com/',
    ]

    it.each(blogUrls)('should return true for %s', (url) => {
      expect(overblogHandler.match(url)).toBe(true)
    })

    const otherUrls: Array<string> = [
      'https://over-blog.com/',
      'https://www.over-blog.com/',
      'https://www.over-blog.fr/',
      'https://alice.kazeo.com/',
      'https://alice.eklablog.com/',
      'https://example.com/',
    ]

    it.each(otherUrls)('should return false for %s', (url) => {
      expect(overblogHandler.match(url)).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Overblog', () => {
      expect(overblogHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return posts feed for blog', () => {
      const value = 'https://alice.over-blog.com/2014/02/meuble-cuisine.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.over-blog.com/rss',
          hint: { key: 'overblog:posts', label: 'Posts' },
        },
      ]

      expect(overblogHandler.resolve(value)).toEqual(expected)
    })

    it('should return the posts feed of the blog for www in front of it', () => {
      const value = 'https://www.alice.over-blog.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.over-blog.com/rss',
          hint: { key: 'overblog:posts', label: 'Posts' },
        },
      ]

      expect(overblogHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the http scheme of the blog', () => {
      const value = 'http://alice.over-blog.fr/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.over-blog.fr/rss',
          hint: { key: 'overblog:posts', label: 'Posts' },
        },
      ]

      expect(overblogHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a feed on over.blog', () => {
      const value = 'https://alice.over.blog/rss'
      const expected: DiscoverUriHint = { key: 'overblog:posts', label: 'Posts' }

      expect(overblogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an http posts feed on a country domain as itself', async () => {
      const value = 'http://alice.over-blog.fr/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [overblogHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'overblog:posts',
            label: 'Posts',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
