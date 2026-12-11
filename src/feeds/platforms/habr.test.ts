import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { habrHandler } from './habr.js'

describe('habrHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://habr.com/ru/hubs/javascript/'],
      [true, 'https://habr.com/ru/users/alice/'],
      [true, 'https://habr.com/en/articles/'],
      [true, 'https://habr.com/'],
      [true, 'https://www.habr.com/ru/users/alice/'],
      [false, 'https://example.com/ru/users/alice/'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(habrHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    const firstFeedValues: Array<[string, string]> = [
      ['https://habr.com/ru/Hubs/javascript/', 'https://habr.com/rss/hubs/javascript/articles/'],
      ['https://habr.com/ru/hub/python/', 'https://habr.com/rss/hubs/python/articles/'],
      ['https://habr.com/de/hubs/javascript/', 'https://habr.com/rss/hubs/javascript/articles/'],
      ['https://habr.com/xx/hubs/javascript/', 'https://habr.com/rss/articles/'],
      [
        'https://habr.com/ru/companies/hub/articles/',
        'https://habr.com/rss/companies/hub/articles/',
      ],
      [
        'https://habr.com/ru/Companies/example/articles/',
        'https://habr.com/rss/companies/example/articles/',
      ],
      [
        'https://habr.com/ru/company/example/blog/123456/',
        'https://habr.com/rss/publications/123456/',
      ],
    ]

    it.each(firstFeedValues)('should return the page feed of %s first', async (url, expected) => {
      const [pageFeed] = await habrHandler.resolve(url, {})

      expect(pageFeed).toMatchObject({ uri: expected })
    })

    it('should keep the plus of a hub as the page writes it', async () => {
      const value = 'https://habr.com/ru/hubs/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'https://habr.com/rss/hubs/c+plus/articles/',
        hint: { key: 'habr:hub', label: 'Hub' },
      }
      const [hubFeed] = await habrHandler.resolve(value, {})

      expect(hubFeed).toEqual(expected)
    })

    it('should return the hub, hub posts, articles and news feeds for a hub page', () => {
      const value = 'https://habr.com/ru/hubs/programming/articles/'
      const expected = [
        {
          uri: 'https://habr.com/rss/hubs/programming/articles/',
          hint: { key: 'habr:hub', label: 'Hub' },
        },
        {
          uri: 'https://habr.com/rss/hubs/programming/posts/',
          hint: { key: 'habr:hub-posts', label: 'Hub posts' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the user feed for a user page', () => {
      const value = 'https://habr.com/en/users/example/posts/'
      const expected = [
        {
          uri: 'https://habr.com/rss/users/example/publications/articles/',
          hint: { key: 'habr:user', label: 'User' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the company feed for a company page', () => {
      const value = 'https://habr.com/ru/companies/example/articles/'
      const expected = [
        {
          uri: 'https://habr.com/rss/companies/example/articles/',
          hint: { key: 'habr:company', label: 'Company' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feeds on habr.com for a page on the www host', () => {
      const value = 'https://www.habr.com/ru/companies/example/articles/'
      const expected = [
        {
          uri: 'https://habr.com/rss/companies/example/articles/',
          hint: { key: 'habr:company', label: 'Company' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the comments feed for an article page', () => {
      const value = 'https://habr.com/ru/articles/123456/'
      const expected = [
        {
          uri: 'https://habr.com/rss/publications/123456/',
          hint: { key: 'habr:comments', label: 'Comments' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the comments and company feeds for a company article page', () => {
      const value = 'https://habr.com/en/companies/example/articles/123456/'
      const expected = [
        {
          uri: 'https://habr.com/rss/publications/123456/',
          hint: { key: 'habr:comments', label: 'Comments' },
        },
        {
          uri: 'https://habr.com/rss/companies/example/articles/',
          hint: { key: 'habr:company', label: 'Company' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the flow feed for a flow page', () => {
      const value = 'https://habr.com/ru/flows/example/'
      const expected = [
        {
          uri: 'https://habr.com/rss/flows/example/articles/',
          hint: { key: 'habr:flow', label: 'Flow' },
        },
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should fall back to the default language', () => {
      const value = 'https://habr.com/'
      const expected = [
        {
          uri: 'https://habr.com/rss/articles/',
          hint: { key: 'habr:articles', label: 'Articles' },
        },
        {
          uri: 'https://habr.com/rss/news/',
          hint: { key: 'habr:news', label: 'News' },
        },
      ]

      expect(habrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for another host', () => {
      expect(habrHandler.resolve('https://example.com/ru/users/alice/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the comments hint for the post feed an article page links', () => {
      const value = 'https://habr.com/ru/rss/post/123456/?fl=ru'
      const expected: DiscoverUriHint = { key: 'habr:comments', label: 'Comments' }

      expect(habrHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a company blog feed as itself', async () => {
      const value = 'https://habr.com/ru/rss/company/example/blog/'
      const options = {
        ...defaultPlatformOptions,
        handlers: [habrHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'habr:company',
            label: 'Company',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
