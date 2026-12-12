import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { listedHandler } from './listed.js'

describe('listedHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://listed.to/@Listed'],
      [false, 'https://listed.to'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(listedHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Listed', () => {
      expect(listedHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return feed URL for blog', () => {
      const value = 'https://listed.to/@Listed'
      const expected = [
        {
          uri: 'https://listed.to/@Listed/feed.rss',
          hint: { key: 'listed:blog', label: 'Blog' },
        },
      ]

      expect(listedHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://listed.to/@c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://listed.to/@c+plus/feed.rss',
        hint: { key: 'listed:blog', label: 'Blog' },
      }
      const [blogFeed] = await listedHandler.resolve(value, {})

      expect(blogFeed).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a feed under the author id', () => {
      const value = 'https://listed.to/authors/12345/feed'
      const expected: DiscoverUriHint = { key: 'listed:blog', label: 'Blog' }

      expect(listedHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the extensionless blog feed as itself', async () => {
      const value = 'https://listed.to/@alice/feed'
      const options = {
        ...defaultPlatformOptions,
        handlers: [listedHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://listed.to/@alice/feed',
          hint: { key: 'listed:blog', label: 'Blog' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
