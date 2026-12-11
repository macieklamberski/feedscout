import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { livejournalHandler } from './livejournal.js'

describe('livejournalHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://alice.livejournal.com'],
      [false, 'https://blog.example.livejournal.com'],
      [true, 'https://www.livejournal.com/users/bob'],
      [true, 'https://www.livejournal.com/~bob'],
      [true, 'https://users.livejournal.com/bob'],
      [true, 'https://community.livejournal.com/alice'],
      [false, 'https://www.livejournal.com'],
      [false, 'https://users.livejournal.com'],
      [false, 'https://community.livejournal.com'],
      [false, 'https://livejournal.com'],
      [false, 'https://example.com'],
      [true, 'https://example.livejournal.com/'],
      [true, 'https://www.livejournal.com/users/alice/tag/books'],
      [true, 'https://users.livejournal.com/alice/tag/books'],
      [true, 'https://example.livejournal.com/tag/books'],
      [true, 'https://www.livejournal.com/users/news'],
      [true, 'https://users.livejournal.com/news'],
      [true, 'https://static.livejournal.com/'],
      [false, 'https://m.livejournal.com/read/user/someuser/'],
      [false, 'https://syndicated.livejournal.com/somefeed/'],
      [false, 'https://www.livejournal.com/users/robots.txt'],
      [false, 'https://users.livejournal.com/robots.txt'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(livejournalHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(livejournalHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return an empty array for a path username that is no host label', () => {
      const value = 'https://www.livejournal.com/~..'

      expect(livejournalHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return an empty array for a path username with an encoded space', () => {
      const value = 'https://www.livejournal.com/users/john%20smith/'

      expect(livejournalHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should write an underscore in a path username as a hyphen in the host', async () => {
      const value = 'https://www.livejournal.com/users/foo_bar/'

      const [first] = await livejournalHandler.resolve(value, {})

      expect(first).toEqual({
        uri: 'https://foo-bar.livejournal.com/data/rss',
        hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
      })
    })

    it('should keep a username with an edge underscore on the users host', async () => {
      const value = 'https://users.livejournal.com/_foo_/'

      const [first] = await livejournalHandler.resolve(value, {})

      expect(first).toEqual({
        uri: 'https://users.livejournal.com/-foo-/data/rss',
        hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
      })
    })

    it('should keep a www path username ending with an underscore on the users host', async () => {
      const value = 'https://www.livejournal.com/users/alice_/'
      const expected: DiscoverUriEntry = {
        uri: 'https://users.livejournal.com/alice-/data/rss',
        hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
      }

      const [first] = await livejournalHandler.resolve(value, {})

      expect(first).toEqual(expected)
    })

    it('should return empty array for a URL outside LiveJournal', () => {
      expect(livejournalHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the tag feed for a capitalized tag segment', () => {
      const value = 'https://alice.livejournal.com/Tag/television'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss?tag=television',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom?tag=television',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS, Atom, and userpics feeds for blog', () => {
      const value = 'https://alice.livejournal.com'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URLs regardless of path', () => {
      const value = 'https://alice.livejournal.com/123456.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should add tag-filtered feeds for /tag/ paths', () => {
      const value = 'https://alice.livejournal.com/tag/television'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss?tag=television',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom?tag=television',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should add tag-filtered feeds for a tag page on the users host', () => {
      const value = 'https://users.livejournal.com/alice/tag/television'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss?tag=television',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom?tag=television',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep a percent-encoded tag encoded once', () => {
      const value = 'https://alice.livejournal.com/tag/caf%C3%A9'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss?tag=caf%C3%A9',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom?tag=caf%C3%A9',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should canonicalise www.livejournal.com/users/{user} to subdomain', () => {
      const value = 'https://www.livejournal.com/users/bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bob.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://bob.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://bob.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should canonicalise www.livejournal.com/users/{user} to subdomain with a capitalized users segment', () => {
      const value = 'https://www.livejournal.com/Users/bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bob.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://bob.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://bob.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should canonicalise users.livejournal.com/{user} legacy host', () => {
      const value = 'https://users.livejournal.com/bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bob.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://bob.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://bob.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for legacy host without user segment', () => {
      expect(livejournalHandler.resolve('https://users.livejournal.com/', {})).toHaveLength(0)
    })

    it('should return empty array for www host without user selector', () => {
      expect(livejournalHandler.resolve('https://www.livejournal.com/random', {})).toHaveLength(0)
    })

    it('should canonicalise community.livejournal.com/{user} legacy host', () => {
      const value = 'https://community.livejournal.com/alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://alice.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://alice.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the http scheme of a journal subdomain page', () => {
      const value = 'http://foo-bar.livejournal.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://foo-bar.livejournal.com/data/rss',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'http://foo-bar.livejournal.com/data/atom',
          hint: { key: 'livejournal:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'http://foo-bar.livejournal.com/data/userpics',
          hint: { key: 'livejournal:userpics', label: 'Userpics', format: 'atom' },
        },
      ]

      expect(livejournalHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a feed on the users host', () => {
      const value = 'https://users.livejournal.com/-bob-/data/rss'
      const expected: DiscoverUriHint = { key: 'livejournal:posts', label: 'Posts', format: 'rss' }

      expect(livejournalHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a tag feed on the community host as itself', async () => {
      const value = 'https://community.livejournal.com/-alice/data/rss?tag=title%3A+example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://community.livejournal.com/-alice/data/rss?tag=title%3A+example',
          hint: { key: 'livejournal:posts-tag', label: 'Tag', format: 'rss' },
        },
      ]
      const entries = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [livejournalHandler],
        baseUrl: value,
      })

      expect(entries).toEqual(expected)
    })
  })
})
