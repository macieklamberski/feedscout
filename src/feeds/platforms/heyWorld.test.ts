import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { heyWorldHandler } from './heyWorld.js'

describe('heyWorldHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://world.hey.com/alice'],
      [false, 'https://hey.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(heyWorldHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://world.hey.com/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://world.hey.com/c+plus/feed.atom',
        hint: { key: 'hey-world:blog', label: 'Blog' },
      }
      const [usernameFeed] = await heyWorldHandler.resolve(value)

      expect(usernameFeed).toEqual(expected)
    })

    it('should return empty array for a URL outside HEY World', () => {
      expect(heyWorldHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for blog', () => {
      const value = 'https://world.hey.com/alice'
      const expected = [
        {
          uri: 'https://world.hey.com/alice/feed.atom',
          hint: { key: 'hey-world:blog', label: 'Blog' },
        },
      ]

      expect(heyWorldHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a blog feed', () => {
      const value = 'https://world.hey.com/alice/feed.atom'
      const expected: DiscoverUriHint = { key: 'hey-world:blog', label: 'Blog' }

      expect(heyWorldHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
