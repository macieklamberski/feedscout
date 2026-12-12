import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { posthavenHandler } from './posthaven.js'

describe('posthavenHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.posthaven.com'],
      [false, 'https://posthaven.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(posthavenHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Posthaven', () => {
      expect(posthavenHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return posts feed for blog', () => {
      const value = 'https://alice.posthaven.com'
      const expected = [
        {
          uri: 'https://alice.posthaven.com/posts.atom',
          hint: { key: 'posthaven:posts', label: 'Posts' },
        },
      ]

      expect(posthavenHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a tag as the page writes it', async () => {
      const value = 'https://alice.posthaven.com/tag/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://alice.posthaven.com/tag/c+plus.atom',
        hint: { key: 'posthaven:tag', label: 'Tag' },
      }
      const [tagFeed] = await posthavenHandler.resolve(value, {})

      expect(tagFeed).toEqual(expected)
    })

    it('should return tag and posts feeds for /tag/{tag}', () => {
      const value = 'https://alice.posthaven.com/tag/Feature%20Releases'
      const expected = [
        {
          uri: 'https://alice.posthaven.com/tag/Feature%20Releases.atom',
          hint: { key: 'posthaven:tag', label: 'Tag' },
        },
        {
          uri: 'https://alice.posthaven.com/posts.atom',
          hint: { key: 'posthaven:posts', label: 'Posts' },
        },
      ]

      expect(posthavenHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed', () => {
      const value = 'https://erin.posthaven.com/posts.atom'
      const expected: DiscoverUriHint = { key: 'posthaven:posts', label: 'Posts' }

      expect(posthavenHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a tag feed as itself', async () => {
      const value = 'https://bob.posthaven.com/tag/webapp.atom'
      const options = {
        ...defaultPlatformOptions,
        handlers: [posthavenHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'posthaven:tag', label: 'Tag' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
