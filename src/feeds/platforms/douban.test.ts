import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { type DoubanUrl, doubanHandler, parseDoubanUrl } from './douban.js'

describe('parseDoubanUrl', () => {
  it('should return the user for a user page', () => {
    const expected: DoubanUrl = { kind: 'user', username: 'alice' }

    expect(parseDoubanUrl('https://www.douban.com/people/alice/')).toEqual(expected)
  })

  it('should return the subject for a subject page on a subdomain', () => {
    const expected: DoubanUrl = { kind: 'subject', subjectId: '1292052' }

    expect(parseDoubanUrl('https://movie.douban.com/subject/1292052/')).toEqual(expected)
  })

  it('should return a one-digit subject id whole', () => {
    const expected: DoubanUrl = { kind: 'subject', subjectId: '1' }

    expect(parseDoubanUrl('https://book.douban.com/subject/1/')).toEqual(expected)
  })

  it('should return undefined for a subject id with a letter', () => {
    expect(parseDoubanUrl('https://book.douban.com/subject/1084336abc/')).toBeUndefined()
  })

  it('should return the home page for the root', () => {
    const expected: DoubanUrl = { kind: 'home' }

    expect(parseDoubanUrl('https://www.douban.com/')).toEqual(expected)
  })

  it('should return undefined for another page', () => {
    expect(parseDoubanUrl('https://www.douban.com/group/')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseDoubanUrl('https://example.com/people/alice/')).toBeUndefined()
  })

  const otherHostValues: Array<string> = [
    'https://accounts.douban.com/',
    'https://api.douban.com/people/alice/',
    'https://a.movie.douban.com/subject/1292052/',
  ]

  it.each(otherHostValues)('should return undefined for another Douban host %s', (value) => {
    expect(parseDoubanUrl(value)).toBeUndefined()
  })
})

describe('doubanHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.douban.com/'],
      [true, 'https://douban.com/'],
      [true, 'https://book.douban.com/'],
      [true, 'https://movie.douban.com/'],
      [true, 'https://music.douban.com/'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(doubanHandler.match(url)).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(doubanHandler.match('not-a-url')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://www.douban.com/people/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.douban.com/feed/people/c+plus/interests',
        hint: { key: 'douban:interests', label: 'Interests' },
      }
      const [feed] = await doubanHandler.resolve(value)

      expect(feed).toEqual(expected)
    })

    const reviewFeeds: Array<DiscoverUriEntry> = [
      {
        uri: 'https://www.douban.com/feed/review/book',
        hint: { key: 'douban:book-reviews', label: 'Book reviews' },
      },
      {
        uri: 'https://www.douban.com/feed/review/movie',
        hint: { key: 'douban:movie-reviews', label: 'Movie reviews' },
      },
      {
        uri: 'https://www.douban.com/feed/review/music',
        hint: { key: 'douban:music-reviews', label: 'Music reviews' },
      },
      {
        uri: 'https://www.douban.com/feed/review/drama',
        hint: { key: 'douban:drama-reviews', label: 'Drama reviews' },
      },
      {
        uri: 'https://www.douban.com/feed/review/movie_new',
        hint: { key: 'douban:new-movie-reviews', label: 'New movie reviews' },
      },
      {
        uri: 'https://www.douban.com/feed/review/best',
        hint: { key: 'douban:popular-reviews', label: 'Popular reviews' },
      },
    ]

    it('should return empty array for a URL outside the platform', () => {
      expect(doubanHandler.resolve('https://example.com/')).toEqual([])
    })

    it('should return interests, reviews, and notes feeds for user page', () => {
      const value = 'https://www.douban.com/people/alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.douban.com/feed/people/alice/interests',
          hint: { key: 'douban:interests', label: 'Interests' },
        },
        {
          uri: 'https://www.douban.com/feed/people/alice/reviews',
          hint: { key: 'douban:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/people/alice/notes',
          hint: { key: 'douban:notes', label: 'Notes' },
        },
        ...reviewFeeds,
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })

    it('should return interests, reviews, and notes feeds for user page with a capitalized people segment', () => {
      const value = 'https://www.douban.com/People/alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.douban.com/feed/people/alice/interests',
          hint: { key: 'douban:interests', label: 'Interests' },
        },
        {
          uri: 'https://www.douban.com/feed/people/alice/reviews',
          hint: { key: 'douban:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/people/alice/notes',
          hint: { key: 'douban:notes', label: 'Notes' },
        },
        ...reviewFeeds,
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })

    it('should return subject reviews feed for subject page', () => {
      const value = 'https://book.douban.com/subject/1084336/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.douban.com/feed/subject/1084336/reviews',
          hint: { key: 'douban:subject-reviews', label: 'Subject reviews' },
        },
        ...reviewFeeds,
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })

    it('should return subject reviews feed for subject page with a capitalized subject segment', () => {
      const value = 'https://book.douban.com/Subject/1084336/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.douban.com/feed/subject/1084336/reviews',
          hint: { key: 'douban:subject-reviews', label: 'Subject reviews' },
        },
        ...reviewFeeds,
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })

    it('should return category review feeds for root page', () => {
      const value = 'https://www.douban.com/'
      const expected = [
        {
          uri: 'https://www.douban.com/feed/review/book',
          hint: { key: 'douban:book-reviews', label: 'Book reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/review/movie',
          hint: { key: 'douban:movie-reviews', label: 'Movie reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/review/music',
          hint: { key: 'douban:music-reviews', label: 'Music reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/review/drama',
          hint: { key: 'douban:drama-reviews', label: 'Drama reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/review/movie_new',
          hint: { key: 'douban:new-movie-reviews', label: 'New movie reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/review/best',
          hint: { key: 'douban:popular-reviews', label: 'Popular reviews' },
        },
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for unrecognized paths', () => {
      const value = 'https://www.douban.com/group/explore'

      expect(doubanHandler.resolve(value)).toEqual([])
    })

    it('should handle user page from subdomain', () => {
      const value = 'https://movie.douban.com/people/alice/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.douban.com/feed/people/alice/interests',
          hint: { key: 'douban:interests', label: 'Interests' },
        },
        {
          uri: 'https://www.douban.com/feed/people/alice/reviews',
          hint: { key: 'douban:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://www.douban.com/feed/people/alice/notes',
          hint: { key: 'douban:notes', label: 'Notes' },
        },
        ...reviewFeeds,
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })

    it('should handle subject page from movie subdomain', () => {
      const value = 'https://movie.douban.com/subject/36873464/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.douban.com/feed/subject/36873464/reviews',
          hint: { key: 'douban:subject-reviews', label: 'Subject reviews' },
        },
        ...reviewFeeds,
      ]

      expect(doubanHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the subject reviews hint for a feed on the movie host', () => {
      const value = 'https://movie.douban.com/feed/subject/1092183/reviews'
      const expected: DiscoverUriHint = { key: 'douban:subject-reviews', label: 'Subject reviews' }

      expect(doubanHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the new movie reviews feed on the apex over http as itself', async () => {
      const value = 'http://douban.com/feed/review/movie_new'
      const options = {
        ...defaultPlatformOptions,
        handlers: [doubanHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'douban:new-movie-reviews', label: 'New movie reviews' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
