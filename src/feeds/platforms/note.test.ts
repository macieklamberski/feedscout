import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { noteHandler } from './note.js'

describe('noteHandler', () => {
  describe('match', () => {
    it('should match a note.com URL', () => {
      expect(noteHandler.match('https://note.com', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(noteHandler.match('https://example.com', {})).toBe(false)
    })

    const unclaimedUrls = ['https://note.com/robots.txt', 'https://example.com/alice']

    it.each(unclaimedUrls)('should not match %s', (value) => {
      expect(noteHandler.match(value, {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed URL for blog', () => {
      const value = 'https://note.com/bob_smith'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://note.com/bob_smith/rss',
          hint: { key: 'note:blog', label: 'Blog' },
        },
        {
          uri: 'https://note.com/rss',
          hint: { key: 'note:featured', label: 'Featured' },
        },
      ]

      expect(noteHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the author blog feed for a note', () => {
      const value = 'https://note.com/bob_smith/n/n1234567890ab'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://note.com/bob_smith/rss',
          hint: { key: 'note:blog', label: 'Blog' },
        },
        {
          uri: 'https://note.com/rss',
          hint: { key: 'note:featured', label: 'Featured' },
        },
      ]

      expect(noteHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for hashtag page', () => {
      const value = 'https://note.com/hashtag/AI'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://note.com/hashtag/AI/rss',
          hint: { key: 'note:hashtag', label: 'Hashtag' },
        },
        {
          uri: 'https://note.com/rss',
          hint: { key: 'note:featured', label: 'Featured' },
        },
      ]

      expect(noteHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a hashtag as the page writes it', async () => {
      const value = 'https://note.com/hashtag/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://note.com/hashtag/c+plus/rss',
        hint: { key: 'note:hashtag', label: 'Hashtag' },
      }
      const [hashtagFeed] = await noteHandler.resolve(value, {})

      expect(hashtagFeed).toEqual(expected)
    })

    it('should return feed URL for magazine page', () => {
      const value = 'https://note.com/notemag/m/m7244518f06ae'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://note.com/notemag/m/m7244518f06ae/rss',
          hint: { key: 'note:magazine', label: 'Magazine' },
        },
        {
          uri: 'https://note.com/rss',
          hint: { key: 'note:featured', label: 'Featured' },
        },
      ]

      expect(noteHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured feed for root path', () => {
      const value = 'https://note.com/'
      const expected = [
        {
          uri: 'https://note.com/rss',
          hint: { key: 'note:featured', label: 'Featured' },
        },
      ]

      expect(noteHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a blog feed on note.mu', () => {
      const value = 'https://note.mu/alice/rss'
      const expected: DiscoverUriHint = { key: 'note:blog', label: 'Blog' }

      expect(noteHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a hashtag feed on note.mu as itself', async () => {
      const value = 'https://note.mu/hashtag/AI/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [noteHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://note.mu/hashtag/AI/rss', hint: { key: 'note:hashtag', label: 'Hashtag' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
