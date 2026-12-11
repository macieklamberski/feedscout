import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { twodayHandler } from './twoday.js'

describe('twodayHandler', () => {
  describe('match', () => {
    it('should return true for a blog', () => {
      expect(twodayHandler.match('https://alice.twoday.net/', {})).toBe(true)
    })

    it('should return false for another host', () => {
      expect(twodayHandler.match('https://example.com/', {})).toBe(false)
    })

    const unmatched: Array<string> = [
      'https://twoday.net/',
      'https://www.twoday.net/',
      'https://www.alice.twoday.net/',
      'not-a-url',
    ]

    it.each(unmatched)('should return false for %s', (url) => {
      expect(twodayHandler.match(url, {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside the platform', () => {
      expect(twodayHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the posts feed for a blog page', () => {
      const value = 'https://alice.twoday.net/stories/1022710479/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.twoday.net/rss',
          hint: { key: 'twoday:posts', label: 'Posts' },
        },
        {
          uri: 'https://alice.twoday.net/summary.rdf',
          hint: { key: 'twoday:summary', label: 'Summaries' },
        },
        {
          uri: 'https://alice.twoday.net/latestcomments.rdf',
          hint: { key: 'twoday:comments', label: 'Comments' },
        },
        {
          uri: 'https://alice.twoday.net/comments.rdf',
          hint: { key: 'twoday:commented', label: 'Recently commented' },
        },
      ]

      expect(twodayHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the blog feeds for the topic index', async () => {
      const value = 'https://alice.twoday.net/topics/'
      const expected: DiscoverUriEntry = {
        uri: 'https://alice.twoday.net/rss',
        hint: { key: 'twoday:posts', label: 'Posts' },
      }
      const [firstFeed] = await twodayHandler.resolve(value, {})

      expect(firstFeed).toEqual(expected)
    })

    it('should return the topic feed for a paged topic with a leading dot', async () => {
      const value = 'https://alice.twoday.net/topics/.Der+Rest/?start=10'
      const expected: DiscoverUriEntry = {
        uri: 'https://alice.twoday.net/topics/.Der+Rest/index.rdf',
        hint: { key: 'twoday:topic', label: 'Topic' },
      }
      const [topicFeed] = await twodayHandler.resolve(value, {})

      expect(topicFeed).toEqual(expected)
    })

    it('should return the topic feed and the posts feed for a topic page', () => {
      const value = 'https://alice.twoday.net/TOPICS/Wo+der+Hase+hinlief/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.twoday.net/topics/Wo+der+Hase+hinlief/index.rdf',
          hint: { key: 'twoday:topic', label: 'Topic' },
        },
        {
          uri: 'https://alice.twoday.net/rss',
          hint: { key: 'twoday:posts', label: 'Posts' },
        },
        {
          uri: 'https://alice.twoday.net/summary.rdf',
          hint: { key: 'twoday:summary', label: 'Summaries' },
        },
        {
          uri: 'https://alice.twoday.net/latestcomments.rdf',
          hint: { key: 'twoday:comments', label: 'Comments' },
        },
        {
          uri: 'https://alice.twoday.net/comments.rdf',
          hint: { key: 'twoday:commented', label: 'Recently commented' },
        },
      ]

      expect(twodayHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the http scheme of an http blog page', () => {
      const value = 'http://alice.twoday.net/stories/1022710479/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.twoday.net/rss',
          hint: { key: 'twoday:posts', label: 'Posts' },
        },
        {
          uri: 'http://alice.twoday.net/summary.rdf',
          hint: { key: 'twoday:summary', label: 'Summaries' },
        },
        {
          uri: 'http://alice.twoday.net/latestcomments.rdf',
          hint: { key: 'twoday:comments', label: 'Comments' },
        },
        {
          uri: 'http://alice.twoday.net/comments.rdf',
          hint: { key: 'twoday:commented', label: 'Recently commented' },
        },
      ]

      expect(twodayHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the http scheme of an http topic page', () => {
      const value = 'http://alice.twoday.net/topics/Wo+der+Hase+hinlief/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://alice.twoday.net/topics/Wo+der+Hase+hinlief/index.rdf',
          hint: { key: 'twoday:topic', label: 'Topic' },
        },
        {
          uri: 'http://alice.twoday.net/rss',
          hint: { key: 'twoday:posts', label: 'Posts' },
        },
        {
          uri: 'http://alice.twoday.net/summary.rdf',
          hint: { key: 'twoday:summary', label: 'Summaries' },
        },
        {
          uri: 'http://alice.twoday.net/latestcomments.rdf',
          hint: { key: 'twoday:comments', label: 'Comments' },
        },
        {
          uri: 'http://alice.twoday.net/comments.rdf',
          hint: { key: 'twoday:commented', label: 'Recently commented' },
        },
      ]

      expect(twodayHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the %2B and the escapes of a topic as the page writes them', async () => {
      const value = 'https://alice.twoday.net/topics/Wo%2Bder+H%C3%A4se/'
      const expected: DiscoverUriEntry = {
        uri: 'https://alice.twoday.net/topics/Wo%2Bder+H%C3%A4se/index.rdf',
        hint: { key: 'twoday:topic', label: 'Topic' },
      }
      const [topicFeed] = await twodayHandler.resolve(value, {})

      expect(topicFeed).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the index.rdf feed', () => {
      const value = 'https://alice.twoday.net/index.rdf'
      const expected: DiscoverUriHint = { key: 'twoday:posts', label: 'Posts' }

      expect(twodayHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a topic rss feed as itself', async () => {
      const value = 'https://alice.twoday.net/topics/Wo+der+Hase+hinlief/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [twodayHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'twoday:topic', label: 'Topic' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
