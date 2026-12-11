import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { rssComHandler } from './rssCom.js'

describe('rssComHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://rss.com/podcasts/podcasting101'],
      [true, 'https://www.rss.com/podcasts/some-show'],
      [true, 'https://rss.com/fil/podcasts/podcasting101'],
      [false, 'https://rss.com/xx/podcasts/podcasting101'],
      [false, 'https://rss.com'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(rssComHandler.match(url, {})).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(rssComHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed URL for podcast', () => {
      const value = 'https://rss.com/podcasts/podcasting101'
      const expected = [
        {
          uri: 'https://media.rss.com/podcasting101/feed.xml',
          hint: { key: 'rss-com:podcast', label: 'Podcast' },
        },
      ]

      expect(rssComHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for podcast with a capitalized podcasts segment', () => {
      const value = 'https://rss.com/Podcasts/podcasting101'
      const expected = [
        {
          uri: 'https://media.rss.com/podcasting101/feed.xml',
          hint: { key: 'rss-com:podcast', label: 'Podcast' },
        },
      ]

      expect(rssComHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL regardless of subpath', () => {
      const value = 'https://rss.com/podcasts/podcasting101/episodes/some-episode'
      const expected = [
        {
          uri: 'https://media.rss.com/podcasting101/feed.xml',
          hint: { key: 'rss-com:podcast', label: 'Podcast' },
        },
      ]

      expect(rssComHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a show as the page writes it', async () => {
      const value = 'https://rss.com/podcasts/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://media.rss.com/c+plus/feed.xml',
        hint: { key: 'rss-com:podcast', label: 'Podcast' },
      }
      const [podcastFeed] = await rssComHandler.resolve(value, {})

      expect(podcastFeed).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://rss.com/'

      expect(rssComHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return empty array for non-podcast paths', () => {
      const value = 'https://rss.com/about'

      expect(rssComHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return feed URL for /es/podcasts/{slug}', () => {
      const value = 'https://rss.com/es/podcasts/podcasting101'
      const expected = [
        {
          uri: 'https://media.rss.com/podcasting101/feed.xml',
          hint: { key: 'rss-com:podcast', label: 'Podcast' },
        },
      ]

      expect(rssComHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feed URL for /it/podcasts/{slug}', () => {
      const value = 'https://rss.com/it/podcasts/podcasting101'
      const expected = [
        {
          uri: 'https://media.rss.com/podcasting101/feed.xml',
          hint: { key: 'rss-com:podcast', label: 'Podcast' },
        },
      ]

      expect(rssComHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed', () => {
      const value = 'https://media.rss.com/charismanews/feed.xml'
      const expected: DiscoverUriHint = { key: 'rss-com:podcast', label: 'Podcast' }

      expect(rssComHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a podcast feed as itself', async () => {
      const value = 'https://media.rss.com/charismanews/feed.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [rssComHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'rss-com:podcast', label: 'Podcast' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
