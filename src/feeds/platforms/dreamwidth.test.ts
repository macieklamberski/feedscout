import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { dreamwidthHandler } from './dreamwidth.js'

describe('dreamwidthHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.dreamwidth.org'],
      [false, 'https://blog.example.dreamwidth.org'],
      [false, 'https://www.alice.dreamwidth.org'],
      [true, 'https://www.dreamwidth.org/users/carol_jones'],
      [true, 'https://www.dreamwidth.org/~carol-jones'],
      [true, 'https://dreamwidth.org/users/carol_jones'],
      [false, 'https://www.dreamwidth.org'],
      [false, 'https://dreamwidth.org'],
      [false, 'https://example.com'],
      [true, 'https://example.dreamwidth.org/'],
      [true, 'https://www.dreamwidth.org/users/alice/tag/books'],
      [true, 'https://example.dreamwidth.org/tag/books'],
      [true, 'https://www.dreamwidth.org/users/some_user'],
      [true, 'https://dreamwidth.org/users/some_user'],
      [false, 'https://www.dreamwidth.org/'],
      [false, 'https://www.dreamwidth.org/users/robots.txt'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(dreamwidthHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(dreamwidthHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return an empty array for a path username that is no host label', () => {
      const value = 'https://www.dreamwidth.org/~..'

      expect(dreamwidthHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return an empty array for a path username with an @', () => {
      const value = 'https://www.dreamwidth.org/~carol@alice'

      expect(dreamwidthHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return an empty array for a path username that names the www host', () => {
      const value = 'https://www.dreamwidth.org/~www'

      expect(dreamwidthHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return empty array for a URL outside Dreamwidth', () => {
      expect(dreamwidthHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return RSS, Atom, and userpics feeds for blog', () => {
      const value = 'https://alice.dreamwidth.org'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the scheme of an http journal page', () => {
      const value = 'http://alice.dreamwidth.org'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://alice.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://alice.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URLs regardless of path', () => {
      const value = 'https://alice.dreamwidth.org/123456.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should add tag-filtered feeds for /tag/ paths', () => {
      const value = 'https://bob.dreamwidth.org/tag/ghc09'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bob.dreamwidth.org/data/rss?tag=ghc09',
          hint: { key: 'dreamwidth:posts-tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/atom?tag=ghc09',
          hint: { key: 'dreamwidth:posts-tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep a percent-encoded tag encoded once', () => {
      const value = 'https://bob.dreamwidth.org/tag/caf%C3%A9'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bob.dreamwidth.org/data/rss?tag=caf%C3%A9',
          hint: { key: 'dreamwidth:posts-tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/atom?tag=caf%C3%A9',
          hint: { key: 'dreamwidth:posts-tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://bob.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for www host without user selector', () => {
      expect(dreamwidthHandler.resolve('https://www.dreamwidth.org/random', {})).toHaveLength(0)
    })

    it('should canonicalise www.dreamwidth.org/users/{user} to subdomain with a hyphen', () => {
      const value = 'https://www.dreamwidth.org/users/carol_jones'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://carol-jones.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://carol-jones.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://carol-jones.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should canonicalise www.dreamwidth.org/users/{user} to subdomain with a hyphen with a capitalized users segment', () => {
      const value = 'https://www.dreamwidth.org/Users/carol_jones'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://carol-jones.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://carol-jones.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://carol-jones.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })

    it('should canonicalise www.dreamwidth.org/~{user} to subdomain', () => {
      const value = 'https://www.dreamwidth.org/~carol-jones'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://carol-jones.dreamwidth.org/data/rss',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://carol-jones.dreamwidth.org/data/atom',
          hint: { key: 'dreamwidth:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://carol-jones.dreamwidth.org/data/userpics',
          hint: { key: 'dreamwidth:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(dreamwidthHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts key for an RSS feed', () => {
      const value = 'https://alice.dreamwidth.org/data/rss'
      const expected: DiscoverUriHint = { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' }

      expect(dreamwidthHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an RSS feed as itself', async () => {
      const value = 'https://alice.dreamwidth.org/data/rss'
      const hint: DiscoverUriHint = { key: 'dreamwidth:posts', label: 'Posts', format: 'rss' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [dreamwidthHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
