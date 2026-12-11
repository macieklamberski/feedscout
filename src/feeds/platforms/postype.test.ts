import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { postypeHandler } from './postype.js'

describe('postypeHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.postype.com/@example'],
      [true, 'https://postype.com/@example'],
      [true, 'https://www.postype.com/@example/post/23216701'],
      [true, 'https://example.postype.com/'],
      [false, 'https://www.postype.com/@'],
      [false, 'https://www.postype.com/explore'],
      [false, 'https://www.postype.com/'],
      [false, 'https://a.b.postype.com'],
      [false, 'https://example.com/@example'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(postypeHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the channel feed for a path form', () => {
      const value = 'https://www.postype.com/@example'
      const expected = [
        {
          uri: 'https://www.postype.com/@example/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a channel as the page writes it', async () => {
      const value = 'https://www.postype.com/@c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.postype.com/@c+plus/rss',
        hint: { key: 'postype:posts', label: 'Posts' },
      }
      const [postsFeed] = await postypeHandler.resolve(value, {})

      expect(postsFeed).toEqual(expected)
    })

    it('should return the channel feed for a post page', () => {
      const value = 'https://www.postype.com/@example/post/23216701'
      const expected = [
        {
          uri: 'https://www.postype.com/@example/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the channel feed for a subdomain form', () => {
      const value = 'https://example.postype.com/'
      const expected = [
        {
          uri: 'https://example.postype.com/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the channel feed under the page scheme for a subdomain opened over http', () => {
      const value = 'http://example.postype.com/'
      const expected = [
        {
          uri: 'http://example.postype.com/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for the main host root', () => {
      expect(postypeHandler.resolve('https://www.postype.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the subdomain feed', () => {
      const value = 'https://example.postype.com/rss'
      const expected: DiscoverUriHint = { key: 'postype:posts', label: 'Posts' }

      expect(postypeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the channel feed as itself', async () => {
      const value = 'https://www.postype.com/@example/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [postypeHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.postype.com/@example/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
