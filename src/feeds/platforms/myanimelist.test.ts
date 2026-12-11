import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { myanimelistHandler } from './myanimelist.js'

describe('myanimelistHandler', () => {
  describe('match', () => {
    it('should match a myanimelist.net URL', () => {
      expect(myanimelistHandler.match('https://myanimelist.net/profile/Bob', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(myanimelistHandler.match('https://example.com', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep a username with & inside the u query value', () => {
      const value = 'https://myanimelist.net/profile/alice&type=rm'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss.php?type=rw&u=alice%26type=rm',
          hint: { key: 'myanimelist:anime', label: 'Anime list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rm&u=alice%26type=rm',
          hint: { key: 'myanimelist:manga', label: 'Manga list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rwe&u=alice%26type=rm',
          hint: { key: 'myanimelist:recently-watched', label: 'Recently watched' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rrm&u=alice%26type=rm',
          hint: { key: 'myanimelist:recently-read', label: 'Recently read' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=blog&u=alice%26type=rm',
          hint: { key: 'myanimelist:blog', label: 'Blog' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep an escaped username escaped once in the u query value', () => {
      const value = 'https://myanimelist.net/profile/a%2Bb'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss.php?type=rw&u=a%2Bb',
          hint: { key: 'myanimelist:anime', label: 'Anime list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rm&u=a%2Bb',
          hint: { key: 'myanimelist:manga', label: 'Manga list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rwe&u=a%2Bb',
          hint: { key: 'myanimelist:recently-watched', label: 'Recently watched' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rrm&u=a%2Bb',
          hint: { key: 'myanimelist:recently-read', label: 'Recently read' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=blog&u=a%2Bb',
          hint: { key: 'myanimelist:blog', label: 'Blog' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return all five feeds for /profile/{user}', () => {
      const value = 'https://myanimelist.net/profile/Bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss.php?type=rw&u=Bob',
          hint: { key: 'myanimelist:anime', label: 'Anime list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rm&u=Bob',
          hint: { key: 'myanimelist:manga', label: 'Manga list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rwe&u=Bob',
          hint: { key: 'myanimelist:recently-watched', label: 'Recently watched' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rrm&u=Bob',
          hint: { key: 'myanimelist:recently-read', label: 'Recently read' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=blog&u=Bob',
          hint: { key: 'myanimelist:blog', label: 'Blog' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feeds for /animelist/{user}', () => {
      const value = 'https://myanimelist.net/animelist/Bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss.php?type=rw&u=Bob',
          hint: { key: 'myanimelist:anime', label: 'Anime list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rm&u=Bob',
          hint: { key: 'myanimelist:manga', label: 'Manga list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rwe&u=Bob',
          hint: { key: 'myanimelist:recently-watched', label: 'Recently watched' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rrm&u=Bob',
          hint: { key: 'myanimelist:recently-read', label: 'Recently read' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=blog&u=Bob',
          hint: { key: 'myanimelist:blog', label: 'Blog' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feeds for /mangalist/{user}', () => {
      const value = 'https://myanimelist.net/mangalist/Bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss.php?type=rw&u=Bob',
          hint: { key: 'myanimelist:anime', label: 'Anime list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rm&u=Bob',
          hint: { key: 'myanimelist:manga', label: 'Manga list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rwe&u=Bob',
          hint: { key: 'myanimelist:recently-watched', label: 'Recently watched' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rrm&u=Bob',
          hint: { key: 'myanimelist:recently-read', label: 'Recently read' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=blog&u=Bob',
          hint: { key: 'myanimelist:blog', label: 'Blog' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feeds for /history/{user}', () => {
      const value = 'https://myanimelist.net/history/Bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss.php?type=rw&u=Bob',
          hint: { key: 'myanimelist:anime', label: 'Anime list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rm&u=Bob',
          hint: { key: 'myanimelist:manga', label: 'Manga list' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rwe&u=Bob',
          hint: { key: 'myanimelist:recently-watched', label: 'Recently watched' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=rrm&u=Bob',
          hint: { key: 'myanimelist:recently-read', label: 'Recently read' },
        },
        {
          uri: 'https://myanimelist.net/rss.php?type=blog&u=Bob',
          hint: { key: 'myanimelist:blog', label: 'Blog' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return news feed for /news', () => {
      const value = 'https://myanimelist.net/news'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return news feed for /news with a capitalized news segment', () => {
      const value = 'https://myanimelist.net/News'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return news feed for /news/{slug}', () => {
      const value = 'https://myanimelist.net/news/12345-some-anime-news'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured feed for /featured', () => {
      const value = 'https://myanimelist.net/featured'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured feed for /featured with a capitalized featured segment', () => {
      const value = 'https://myanimelist.net/Featured'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured feed for /featured/{slug}', () => {
      const value = 'https://myanimelist.net/featured/12345-some-feature'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://myanimelist.net/rss/featured.xml',
          hint: { key: 'myanimelist:featured', label: 'Featured' },
        },
        {
          uri: 'https://myanimelist.net/rss/news.xml',
          hint: { key: 'myanimelist:news', label: 'News' },
        },
      ]

      expect(myanimelistHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the news hint for the news feed on the www host', () => {
      const value = 'http://www.myanimelist.net/rss/news.xml'
      const expected: DiscoverUriHint = { key: 'myanimelist:news', label: 'News' }

      expect(myanimelistHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return an anime list feed as itself', async () => {
    const value = 'https://myanimelist.net/rss.php?type=rw&u=AliceFox'
    const hint: DiscoverUriHint = { key: 'myanimelist:anime', label: 'Anime list' }
    const options = {
      ...defaultPlatformOptions,
      handlers: [myanimelistHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
