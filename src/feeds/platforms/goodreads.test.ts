import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { goodreadsHandler } from './goodreads.js'

describe('goodreadsHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.goodreads.com/user/show/1-alice-smith'],
      [true, 'https://www.goodreads.com/User/show/1-alice-smith'],
      [true, 'https://www.goodreads.com/user/Show/1-alice-smith'],
      [true, 'https://www.goodreads.com/user/show/4082853'],
      [true, 'https://goodreads.com/user/show/1'],
      [true, 'https://www.goodreads.com/review/list/1-alice-smith'],
      [true, 'https://www.goodreads.com/Review/list/1-alice-smith'],
      [true, 'https://www.goodreads.com/review/List/1-alice-smith'],
      [true, 'https://www.goodreads.com/review/list/4082853'],
      [false, 'https://www.goodreads.com/user/show/abc-alice'],
      [false, 'https://www.goodreads.com/review/list/abc-alice'],
      [false, 'https://www.goodreads.com/book/show/5907.The_Hobbit'],
      [false, 'https://www.goodreads.com/author/show/3354.Haruki_Murakami'],
      [false, 'https://www.goodreads.com/genres/fiction'],
      [false, 'https://www.goodreads.com/list/show/1.Best_Books_Ever'],
      [false, 'https://www.goodreads.com/choiceawards'],
      [false, 'https://www.goodreads.com'],
      [false, 'https://example.com/user/show/1'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(goodreadsHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return updates and reviews feeds for user page', () => {
      const value = 'https://www.goodreads.com/user/show/1-alice-smith'
      const expected = [
        {
          uri: 'https://www.goodreads.com/user/updates_rss/1',
          hint: { key: 'goodreads:updates', label: 'Updates' },
        },
        {
          uri: 'https://www.goodreads.com/review/list_rss/1',
          hint: { key: 'goodreads:reviews', label: 'Reviews' },
        },
      ]

      expect(goodreadsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return reviews and updates feeds for review list page', () => {
      const value = 'https://www.goodreads.com/review/list/1-alice-smith'
      const expected = [
        {
          uri: 'https://www.goodreads.com/review/list_rss/1',
          hint: { key: 'goodreads:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://www.goodreads.com/user/updates_rss/1',
          hint: { key: 'goodreads:updates', label: 'Updates' },
        },
      ]

      expect(goodreadsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include shelf feed when shelf query param is set', () => {
      const value = 'https://www.goodreads.com/review/list/1-alice?shelf=read'
      const expected = [
        {
          uri: 'https://www.goodreads.com/review/list_rss/1?shelf=read',
          hint: { key: 'goodreads:shelf', label: 'Shelf' },
        },
        {
          uri: 'https://www.goodreads.com/review/list_rss/1',
          hint: { key: 'goodreads:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://www.goodreads.com/user/updates_rss/1',
          hint: { key: 'goodreads:updates', label: 'Updates' },
        },
      ]

      expect(goodreadsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should encode special characters in shelf name', () => {
      const value = 'https://www.goodreads.com/review/list/1?shelf=currently%20reading'
      const expected = [
        {
          uri: 'https://www.goodreads.com/review/list_rss/1?shelf=currently%20reading',
          hint: { key: 'goodreads:shelf', label: 'Shelf' },
        },
        {
          uri: 'https://www.goodreads.com/review/list_rss/1',
          hint: { key: 'goodreads:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://www.goodreads.com/user/updates_rss/1',
          hint: { key: 'goodreads:updates', label: 'Updates' },
        },
      ]

      expect(goodreadsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feeds on the https www host for an http page on the bare host', () => {
      const value = 'http://goodreads.com/user/show/1-alice-smith'
      const expected = [
        {
          uri: 'https://www.goodreads.com/user/updates_rss/1',
          hint: { key: 'goodreads:updates', label: 'Updates' },
        },
        {
          uri: 'https://www.goodreads.com/review/list_rss/1',
          hint: { key: 'goodreads:reviews', label: 'Reviews' },
        },
      ]

      expect(goodreadsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for book pages', () => {
      const value = 'https://www.goodreads.com/book/show/5907.The_Hobbit'

      expect(goodreadsHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the reviews hint for a review list feed on the bare host over http', () => {
      const value = 'http://goodreads.com/review/list_rss/12345'
      const expected: DiscoverUriHint = { key: 'goodreads:reviews', label: 'Reviews' }

      expect(goodreadsHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a private shelf feed as itself', async () => {
      const value = 'https://www.goodreads.com/review/list_rss/12345?key=abc123&shelf=read'
      const options = {
        ...defaultPlatformOptions,
        handlers: [goodreadsHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'goodreads:private-shelf', label: 'Private shelf' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
