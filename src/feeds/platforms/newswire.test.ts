import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { newswireHandler } from './newswire.js'

describe('newswireHandler', () => {
  describe('match', () => {
    it('should return true for a newsroom', () => {
      expect(newswireHandler.match('https://acme.newswire.com/', {})).toBe(true)
    })

    it('should return false for another host', () => {
      expect(newswireHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should return false for a Newswire host that is not a newsroom', () => {
      expect(newswireHandler.match('https://www.acme.newswire.com/', {})).toBe(false)
      expect(newswireHandler.match('https://www.newswire.com/', {})).toBe(false)
      expect(newswireHandler.match('https://newswire.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Newswire', () => {
      expect(newswireHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the newsroom feed for a newsroom', () => {
      const value = 'https://acme.newswire.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the newsroom feed first for a page without its own feed', async () => {
      const expected: DiscoverUriEntry = {
        uri: 'https://acme.newswire.com/browse/rss',
        hint: { key: 'newswire:newsroom', label: 'Newsroom' },
      }

      for (const value of [
        'https://acme.newswire.com/news/acme-opens-a-new-office-12345678',
        'https://acme.newswire.com/browse/beat/business-marketing/extra',
        'https://acme.newswire.com/browse/social/twitter',
        'https://acme.newswire.com/browse/podcasts',
        'https://acme.newswire.com/browse/tag/marketing',
      ]) {
        const [newsroomFeed] = await newswireHandler.resolve(value, {})

        expect(newsroomFeed).toEqual(expected)
      }
    })

    it('should return the newsroom feed of the service newsroom on mediaroom', async () => {
      const value = 'https://mediaroom.newswire.com/'
      const expected: DiscoverUriEntry = {
        uri: 'https://mediaroom.newswire.com/browse/rss',
        hint: { key: 'newswire:newsroom', label: 'Newsroom' },
      }
      const [newsroomFeed] = await newswireHandler.resolve(value, {})

      expect(newsroomFeed).toEqual(expected)
    })

    it('should return the beat feed first for an uppercase route word', async () => {
      const value = 'https://acme.newswire.com/Browse/Beat/business-marketing'
      const expected: DiscoverUriEntry = {
        uri: 'https://acme.newswire.com/browse/rss/beat/business-marketing',
        hint: { key: 'newswire:beat', label: 'Beat' },
      }
      const [beatFeed] = await newswireHandler.resolve(value, {})

      expect(beatFeed).toEqual(expected)
    })

    it('should return the press releases feed first for an uppercase content type', async () => {
      const value = 'https://acme.newswire.com/browse/PR'
      const expected: DiscoverUriEntry = {
        uri: 'https://acme.newswire.com/browse/rss/pr',
        hint: { key: 'newswire:press-releases', label: 'Press releases' },
      }
      const [pressReleasesFeed] = await newswireHandler.resolve(value, {})

      expect(pressReleasesFeed).toEqual(expected)
    })

    it('should return the images feed first for an images page', () => {
      const value = 'https://acme.newswire.com/browse/image'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the videos feed first for a videos page', () => {
      const value = 'https://acme.newswire.com/browse/video'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the audio feed first for an audio page', () => {
      const value = 'https://acme.newswire.com/browse/audio'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the events feed first for an events page', () => {
      const value = 'https://acme.newswire.com/browse/event'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the beat feed first for a beat page', () => {
      const value = 'https://acme.newswire.com/browse/beat/business-marketing'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/beat/business-marketing',
          hint: { key: 'newswire:beat', label: 'Beat' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the press releases feed first for a press releases page', () => {
      const value = 'https://acme.newswire.com/browse/pr'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the news feed first for a news page', () => {
      const value = 'https://acme.newswire.com/browse/news'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the social wire feed first for a social wire page', () => {
      const value = 'https://acme.newswire.com/browse/social'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'https://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feeds under the page scheme for an http page', () => {
      const value = 'http://acme.newswire.com/browse/pr'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://acme.newswire.com/browse/rss/pr',
          hint: { key: 'newswire:press-releases', label: 'Press releases' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss',
          hint: { key: 'newswire:newsroom', label: 'Newsroom' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss/news',
          hint: { key: 'newswire:news', label: 'News' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss/social',
          hint: { key: 'newswire:social', label: 'Social wire' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss/image',
          hint: { key: 'newswire:images', label: 'Images' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss/video',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss/audio',
          hint: { key: 'newswire:audio', label: 'Audio' },
        },
        {
          uri: 'http://acme.newswire.com/browse/rss/event',
          hint: { key: 'newswire:events', label: 'Events' },
        },
      ]

      expect(newswireHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the newsroom hint for a newsroom feed', () => {
      const value = 'https://acme.newswire.com/browse/rss'
      const expected: DiscoverUriHint = { key: 'newswire:newsroom', label: 'Newsroom' }

      expect(newswireHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a videos feed with a trailing slash over http as itself', async () => {
      const value = 'http://acme.newswire.com/browse/rss/video/'
      const options = {
        ...defaultPlatformOptions,
        handlers: [newswireHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://acme.newswire.com/browse/rss/video/',
          hint: { key: 'newswire:videos', label: 'Videos' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
