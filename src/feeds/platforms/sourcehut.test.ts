import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { sourcehutHandler } from './sourcehut.js'

describe('sourcehutHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://git.sr.ht/~example/project'],
      [true, 'https://git.sr.ht/~example/project/log/main'],
      [true, 'https://sr.ht/~example/project/'],
      [false, 'https://git.sr.ht/~example'],
      [false, 'https://todo.sr.ht/~example/project'],
      [false, 'https://git.sr.ht/example/project'],
      [false, 'https://sr.ht/~/'],
      [false, 'https://sr.ht/'],
      [false, 'https://lists.sr.ht/~example'],
      [false, 'https://example.com/~example'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(sourcehutHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the commits and refs feeds', () => {
      const value = 'https://git.sr.ht/~example/project'
      const expected = [
        {
          uri: 'https://git.sr.ht/~example/project/log/rss.xml',
          hint: { key: 'sourcehut:commits', label: 'Commits' },
        },
        {
          uri: 'https://git.sr.ht/~example/project/refs/rss.xml',
          hint: { key: 'sourcehut:refs', label: 'Refs' },
        },
      ]

      expect(sourcehutHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a repository as the page writes it', async () => {
      const value = 'https://git.sr.ht/~alice/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://git.sr.ht/~alice/c+plus/log/rss.xml',
        hint: { key: 'sourcehut:commits', label: 'Commits' },
      }
      const [commitsFeed] = await sourcehutHandler.resolve(value, {})

      expect(commitsFeed).toEqual(expected)
    })

    it('should return https feeds for an http repository page', () => {
      const value = 'http://git.sr.ht/~example/project'
      const expected = [
        {
          uri: 'https://git.sr.ht/~example/project/log/rss.xml',
          hint: { key: 'sourcehut:commits', label: 'Commits' },
        },
        {
          uri: 'https://git.sr.ht/~example/project/refs/rss.xml',
          hint: { key: 'sourcehut:refs', label: 'Refs' },
        },
      ]

      expect(sourcehutHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the project feed for a project page', () => {
      const value = 'https://sr.ht/~example/project/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://sr.ht/~example/project/feed.rss',
          hint: { key: 'sourcehut:project', label: 'Project' },
        },
      ]

      expect(sourcehutHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a tracker page', () => {
      const value = 'https://todo.sr.ht/~example/project'
      const expected: Array<DiscoverUriEntry> = []

      expect(sourcehutHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a user path', () => {
      expect(sourcehutHandler.resolve('https://git.sr.ht/~example', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the commit history hint for a log feed at a commit hash', () => {
      const value =
        'https://git.sr.ht/~example/project/log/0123456789abcdef0123456789abcdef01234567/rss.xml'
      const expected: DiscoverUriHint = { key: 'sourcehut:commit-history', label: 'Commit history' }

      expect(sourcehutHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a commits feed as itself', async () => {
      const value = 'https://git.sr.ht/~example/project/log/rss.xml'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://git.sr.ht/~example/project/log/rss.xml',
          hint: { key: 'sourcehut:commits', label: 'Commits' },
        },
      ]
      const entries = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [sourcehutHandler],
        baseUrl: value,
      })

      expect(entries).toEqual(expected)
    })
  })
})
