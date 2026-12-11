import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { proseHandler } from './prose.js'

describe('proseHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.prose.sh'],
      [false, 'https://blog.example.prose.sh'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(proseHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside prose.sh', () => {
      expect(proseHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for blog', () => {
      const value = 'https://alice.prose.sh'
      const expected = [
        {
          uri: 'https://alice.prose.sh/rss',
          hint: { key: 'prose:blog', label: 'Blog' },
        },
      ]

      expect(proseHandler.resolve(value)).toEqual(expected)
    })

    it('should return tag-filtered feed when tag query is set', () => {
      const value = 'https://alice.prose.sh/?tag=announcement'
      const expected = [
        {
          uri: 'https://alice.prose.sh/rss?tag=announcement',
          hint: { key: 'prose:tag', label: 'Tag' },
        },
      ]

      expect(proseHandler.resolve(value)).toEqual(expected)
    })

    it('should return discovery feed for apex prose.sh', () => {
      const value = 'https://prose.sh/'
      const expected = [
        {
          uri: 'https://prose.sh/rss',
          hint: { key: 'prose:discovery', label: 'Discovery' },
        },
      ]

      expect(proseHandler.resolve(value)).toEqual(expected)
    })

    it('should return the blog feed of the user named www for its home page', () => {
      const value = 'https://www.prose.sh/'
      const expected = [
        {
          uri: 'https://www.prose.sh/rss',
          hint: { key: 'prose:blog', label: 'Blog' },
        },
      ]

      expect(proseHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a blog atom feed', () => {
      const value = 'https://alice.prose.sh/atom'
      const expected: DiscoverUriHint = { key: 'prose:blog', label: 'Blog' }

      expect(proseHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return a blog atom feed as the feed it is', async () => {
    const value = 'https://alice.prose.sh/atom'
    const options = {
      ...defaultPlatformOptions,
      handlers: [proseHandler],
      baseUrl: value,
    }
    const expected = [{ uri: value, hint: { key: 'prose:blog', label: 'Blog' } }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
