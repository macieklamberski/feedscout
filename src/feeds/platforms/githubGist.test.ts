import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { githubGistHandler } from './githubGist.js'

describe('githubGistHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://gist.github.com/alice'],
      [true, 'https://gist.github.com/alice/1234567890abcdef'],
      [true, 'https://gist.github.com/alice/public'],
      [true, 'https://gist.github.com/alice/secret'],
      [true, 'https://gist.github.com/alice.atom'],
      [true, 'https://gist.github.com/discover.atom'],
      [true, 'https://gist.github.com/Discover/'],
      [true, 'https://gist.github.com/alice/starred'],
      [true, 'https://gist.github.com/alice/Starred'],
      [true, 'https://gist.github.com/alice/forks'],
      [true, 'https://gist.github.com/alice/forked'],
      [true, 'https://gist.github.com/alice/forks/'],
      [true, 'https://gist.github.com/alice/Forks'],
      [false, 'https://gist.github.com/robots.txt'],
      [false, 'https://gist.github.com/'],
      [false, 'https://www.gist.github.com/octocat'],
      [false, 'https://github.com/alice'],
      [false, 'https://example.com/gist'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(githubGistHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://gist.github.com/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://gist.github.com/c+plus.atom',
        hint: { key: 'github-gist:gists', label: 'Gists' },
      }
      const [usernameFeed] = await githubGistHandler.resolve(value, {})

      expect(usernameFeed).toEqual(expected)
    })

    it('should return Atom feed URL for user gists page', () => {
      const value = 'https://gist.github.com/alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://gist.github.com/alice.atom',
          hint: { key: 'github-gist:gists', label: 'Gists' },
        },
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    const gainedValues: Array<string> = [
      'https://gist.github.com/alice/public',
      'https://gist.github.com/alice/secret',
    ]

    it.each(gainedValues)('should return the user gists feed for %s', (value) => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://gist.github.com/alice.atom',
          hint: { key: 'github-gist:gists', label: 'Gists' },
        },
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return starred gists feed for user starred page', () => {
      const value = 'https://gist.github.com/alice/starred'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://gist.github.com/alice/starred.atom',
          hint: { key: 'github-gist:starred', label: 'Starred' },
        },
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the forked gists feed for user forks page', () => {
      const value = 'https://gist.github.com/alice/forks'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://gist.github.com/alice/forked.atom',
          hint: { key: 'github-gist:forks', label: 'Forks' },
        },
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return discover feed for discover page', () => {
      const value = 'https://gist.github.com/discover'
      const expected = [
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return discover feed for discover page with a capitalized discover segment', () => {
      const value = 'https://gist.github.com/Discover'
      const expected = [
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return discover feed with trailing slash', () => {
      const value = 'https://gist.github.com/discover/'
      const expected = [
        {
          uri: 'https://gist.github.com/discover.atom',
          hint: { key: 'github-gist:discover', label: 'Discover' },
        },
      ]

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return nothing for the homepage', () => {
      const value = 'https://gist.github.com/'
      const expected: Array<DiscoverUriEntry> = []

      expect(githubGistHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the gists hint for the forks path the site serves as the user gists', () => {
      const value = 'https://gist.github.com/alice/forks.atom'
      const expected: DiscoverUriHint = { key: 'github-gist:gists', label: 'Gists' }

      expect(githubGistHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('as a feed URL input', () => {
    it('should return a starred feed as given', async () => {
      const value = 'https://gist.github.com/alice/starred.atom'
      const options = {
        ...defaultPlatformOptions,
        handlers: [githubGistHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://gist.github.com/alice/starred.atom',
          hint: { key: 'github-gist:starred', label: 'Starred' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
