import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { NebulaUrl } from './nebula.js'
import { nebulaHandler, parseNebulaUrl } from './nebula.js'

describe('parseNebulaUrl', () => {
  it('should return the slug for a channel page', () => {
    const expected: NebulaUrl = { kind: 'channel', slug: 'alicescience' }

    expect(parseNebulaUrl('https://nebula.tv/alicescience')).toEqual(expected)
  })

  it('should return explore for the home page', () => {
    const expected: NebulaUrl = { kind: 'explore' }

    expect(parseNebulaUrl('https://nebula.tv/')).toEqual(expected)
  })

  it('should return explore with the category of an explore page', () => {
    const expected: NebulaUrl = { kind: 'explore', category: 'Science' }

    expect(parseNebulaUrl('https://nebula.tv/explore?category=Science')).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parseNebulaUrl('https://example.com/alicescience')).toBeUndefined()
  })
})

describe('nebulaHandler', () => {
  describe('match', () => {
    it('should match a nebula.tv URL', () => {
      expect(nebulaHandler.match('https://nebula.tv')).toBe(true)
    })

    it('should not match another host', () => {
      expect(nebulaHandler.match('https://example.com')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return free and Plus feeds for channel', () => {
      const value = 'https://nebula.tv/alicescience'
      const expected = [
        {
          uri: 'https://rss.nebula.app/video/channels/alicescience.rss',
          hint: { key: 'nebula:videos', label: 'Videos' },
        },
        {
          uri: 'https://rss.nebula.app/video/channels/alicescience.rss?plus=true',
          hint: { key: 'nebula:videos-plus', label: 'Videos (Plus)' },
        },
      ]

      expect(nebulaHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a channel slug as the page writes it', async () => {
      const value = 'https://nebula.tv/alice+bob'
      const expected: DiscoverUriEntry = {
        uri: 'https://rss.nebula.app/video/channels/alice+bob.rss',
        hint: { key: 'nebula:videos', label: 'Videos' },
      }
      const [videosFeed] = await nebulaHandler.resolve(value)

      expect(videosFeed).toEqual(expected)
    })

    it('should return global feeds for root path', () => {
      const value = 'https://nebula.tv/'
      const expected = [
        {
          uri: 'https://rss.nebula.app/video.rss',
          hint: { key: 'nebula:videos-all', label: 'All Videos' },
        },
        {
          uri: 'https://rss.nebula.app/video.rss?plus=true',
          hint: { key: 'nebula:videos-all-plus', label: 'All Videos (Plus)' },
        },
        {
          uri: 'https://rss.nebula.app/video/categories/originals.rss',
          hint: { key: 'nebula:originals', label: 'Nebula Originals' },
        },
        {
          uri: 'https://rss.nebula.app/video/channels.rss',
          hint: { key: 'nebula:channels', label: 'Recently Added Channels' },
        },
      ]

      expect(nebulaHandler.resolve(value)).toEqual(expected)
    })

    it('should return category feeds when category query is set', () => {
      const value = 'https://nebula.tv/videos?category=technology'
      const expected = [
        {
          uri: 'https://rss.nebula.app/video/categories/technology.rss',
          hint: { key: 'nebula:category', label: 'Category' },
        },
        {
          uri: 'https://rss.nebula.app/video/categories/technology.rss?plus=true',
          hint: { key: 'nebula:category-plus', label: 'Category (Plus)' },
        },
        {
          uri: 'https://rss.nebula.app/video.rss',
          hint: { key: 'nebula:videos-all', label: 'All Videos' },
        },
        {
          uri: 'https://rss.nebula.app/video.rss?plus=true',
          hint: { key: 'nebula:videos-all-plus', label: 'All Videos (Plus)' },
        },
        {
          uri: 'https://rss.nebula.app/video/categories/originals.rss',
          hint: { key: 'nebula:originals', label: 'Nebula Originals' },
        },
        {
          uri: 'https://rss.nebula.app/video/channels.rss',
          hint: { key: 'nebula:channels', label: 'Recently Added Channels' },
        },
      ]

      expect(nebulaHandler.resolve(value)).toEqual(expected)
    })

    it('should escape a slash in the category', () => {
      const value = 'https://nebula.tv/explore/videos?category=science%2Ftech'
      const expected = [
        {
          uri: 'https://rss.nebula.app/video/categories/science%2Ftech.rss',
          hint: { key: 'nebula:category', label: 'Category' },
        },
        {
          uri: 'https://rss.nebula.app/video/categories/science%2Ftech.rss?plus=true',
          hint: { key: 'nebula:category-plus', label: 'Category (Plus)' },
        },
        {
          uri: 'https://rss.nebula.app/video.rss',
          hint: { key: 'nebula:videos-all', label: 'All Videos' },
        },
        {
          uri: 'https://rss.nebula.app/video.rss?plus=true',
          hint: { key: 'nebula:videos-all-plus', label: 'All Videos (Plus)' },
        },
        {
          uri: 'https://rss.nebula.app/video/categories/originals.rss',
          hint: { key: 'nebula:originals', label: 'Nebula Originals' },
        },
        {
          uri: 'https://rss.nebula.app/video/channels.rss',
          hint: { key: 'nebula:channels', label: 'Recently Added Channels' },
        },
      ]

      expect(nebulaHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the videos hint for a channel feed', () => {
      const value = 'https://rss.nebula.app/video/channels/alice-film-club.rss'
      const expected: DiscoverUriHint = { key: 'nebula:videos', label: 'Videos' }

      expect(nebulaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a channel feed as itself', async () => {
      const value = 'https://rss.nebula.app/video/channels/alice-film-club.rss'
      const hint: DiscoverUriHint = { key: 'nebula:videos', label: 'Videos' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [nebulaHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
