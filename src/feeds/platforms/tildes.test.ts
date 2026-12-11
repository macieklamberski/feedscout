import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { tildesHandler } from './tildes.js'

describe('tildesHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://tildes.net/~tech'],
      [true, 'https://www.tildes.net/~science'],
      [true, 'https://tildes.net'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(tildesHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(tildesHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    const topicsRssFeed: DiscoverUriEntry = {
      uri: 'https://tildes.net/topics.rss',
      hint: { key: 'tildes:topics', label: 'Topics', format: 'rss' },
    }
    const topicsAtomFeed: DiscoverUriEntry = {
      uri: 'https://tildes.net/topics.atom',
      hint: { key: 'tildes:topics', label: 'Topics', format: 'atom' },
    }

    it('should return empty array for a URL outside Tildes', () => {
      expect(tildesHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return RSS and Atom feeds for group', () => {
      const value = 'https://tildes.net/~tech'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://tildes.net/~tech/topics.rss',
          hint: { key: 'tildes:group', label: 'Group', format: 'rss' },
        },
        {
          uri: 'https://tildes.net/~tech/topics.atom',
          hint: { key: 'tildes:group', label: 'Group', format: 'atom' },
        },
        topicsRssFeed,
        topicsAtomFeed,
      ]

      expect(tildesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return group feeds regardless of subpath', () => {
      const value = 'https://tildes.net/~tech/some-topic'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://tildes.net/~tech/topics.rss',
          hint: { key: 'tildes:group', label: 'Group', format: 'rss' },
        },
        {
          uri: 'https://tildes.net/~tech/topics.atom',
          hint: { key: 'tildes:group', label: 'Group', format: 'atom' },
        },
        topicsRssFeed,
        topicsAtomFeed,
      ]

      expect(tildesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a group as the page writes it', async () => {
      const value = 'https://tildes.net/~c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://tildes.net/~c+plus/topics.rss',
        hint: { key: 'tildes:group', label: 'Group', format: 'rss' },
      }
      const [groupFeed] = await tildesHandler.resolve(value, {})

      expect(groupFeed).toEqual(expected)
    })

    it('should return global topics feeds for root path', () => {
      const value = 'https://tildes.net/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://tildes.net/topics.rss',
          hint: { key: 'tildes:topics', label: 'Topics', format: 'rss' },
        },
        {
          uri: 'https://tildes.net/topics.atom',
          hint: { key: 'tildes:topics', label: 'Topics', format: 'atom' },
        },
      ]

      expect(tildesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return global topics feeds for a page outside a group', () => {
      const value = 'https://tildes.net/groups'
      const expected: Array<DiscoverUriEntry> = [topicsRssFeed, topicsAtomFeed]

      expect(tildesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return group tag feeds for a group page with a tag', () => {
      const value = 'https://tildes.net/~tech?tag=programming'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://tildes.net/~tech/topics.rss?tag=programming',
          hint: { key: 'tildes:group-tag', label: 'Group tag', format: 'rss' },
        },
        {
          uri: 'https://tildes.net/~tech/topics.atom?tag=programming',
          hint: { key: 'tildes:group-tag', label: 'Group tag', format: 'atom' },
        },
        topicsRssFeed,
        topicsAtomFeed,
      ]

      expect(tildesHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return tag feeds for the home page with a tag', () => {
      const value = 'https://tildes.net/?tag=programming'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://tildes.net/topics.rss?tag=programming',
          hint: { key: 'tildes:tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://tildes.net/topics.atom?tag=programming',
          hint: { key: 'tildes:tag', label: 'Tag', format: 'atom' },
        },
        topicsRssFeed,
        topicsAtomFeed,
      ]

      expect(tildesHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the group tag hint for a group feed with a tag', () => {
      const value = 'https://tildes.net/~example/topics.rss?tag=example'
      const expected: DiscoverUriHint = {
        key: 'tildes:group-tag',
        label: 'Group tag',
        format: 'rss',
      }

      expect(tildesHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('discoverUrisFromPlatform', () => {
    it('should return a tag feed on the www host over http as itself', async () => {
      const value = 'http://www.tildes.net/topics.atom?tag=example'
      const options = {
        ...defaultPlatformOptions,
        handlers: [tildesHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.tildes.net/topics.atom?tag=example',
          hint: { key: 'tildes:tag', label: 'Tag', format: 'atom' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
