import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { bookwyrmHandler, isBookwyrmHtml } from './bookwyrm.js'

const bookwyrmHtml = '<html><head><meta name="generator" content="BookWyrm"></head></html>'
const otherHtml = '<html><head><meta name="generator" content="WordPress"></head></html>'

describe('bookwyrmHandler', () => {
  describe('isBookwyrmHtml', () => {
    it('should return true for BookWyrm generator meta tag', () => {
      expect(isBookwyrmHtml(bookwyrmHtml)).toBe(true)
    })

    it('should be case-insensitive', () => {
      expect(isBookwyrmHtml('<meta name="generator" content="bookwyrm">')).toBe(true)
      expect(isBookwyrmHtml('<meta name="generator" content="BOOKWYRM">')).toBe(true)
    })

    it('should return true for the footer source link without a generator meta', () => {
      const value = '<a href="https://github.com/bookwyrm-social/bookwyrm">Source code</a>'

      expect(isBookwyrmHtml(value)).toBe(true)
    })

    it('should return false for a link to another project in the same organisation', () => {
      const value = '<a href="https://github.com/bookwyrm-social/bookwyrm-docs">Docs</a>'

      expect(isBookwyrmHtml(value)).toBe(false)
    })

    it('should return false for non-BookWyrm generator', () => {
      expect(isBookwyrmHtml(otherHtml)).toBe(false)
    })

    it('should return false for empty content', () => {
      expect(isBookwyrmHtml('')).toBe(false)
    })
  })

  describe('match', () => {
    it('should return true for profile URL with BookWyrm content', () => {
      const isMatch = bookwyrmHandler.match('https://books.example.com/user/mouse', {
        content: bookwyrmHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should return false without content', () => {
      expect(bookwyrmHandler.match('https://books.example.com/user/mouse', {})).toBe(false)
    })

    it('should return false for non-BookWyrm content', () => {
      const isMatch = bookwyrmHandler.match('https://books.example.com/user/mouse', {
        content: otherHtml,
      })

      expect(isMatch).toBe(false)
    })

    it('should return false for non-user paths', () => {
      const isMatch = bookwyrmHandler.match('https://books.example.com/about', {
        content: bookwyrmHtml,
      })

      expect(isMatch).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return activity, reviews, quotes, and comments feeds for profile', () => {
      const value = 'https://books.example.com/user/mouse'
      const expected = [
        {
          uri: 'https://books.example.com/user/mouse/rss',
          hint: { key: 'bookwyrm:activity', label: 'Activity' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-reviews',
          hint: { key: 'bookwyrm:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-quotes',
          hint: { key: 'bookwyrm:quotes', label: 'Quotes' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-comments',
          hint: { key: 'bookwyrm:comments', label: 'Comments' },
        },
      ]

      expect(bookwyrmHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a shelf as the page writes it', async () => {
      const value = 'https://books.example.com/user/mouse/books/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://books.example.com/user/mouse/books/c+plus/rss',
        hint: { key: 'bookwyrm:shelf', label: 'Shelf' },
      }
      const [shelfFeed] = await bookwyrmHandler.resolve(value, {})

      expect(shelfFeed).toEqual(expected)
    })

    it('should return all four feeds for a user subpage', () => {
      const value = 'https://books.example.com/user/mouse/books'
      const expected = [
        {
          uri: 'https://books.example.com/user/mouse/rss',
          hint: { key: 'bookwyrm:activity', label: 'Activity' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-reviews',
          hint: { key: 'bookwyrm:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-quotes',
          hint: { key: 'bookwyrm:quotes', label: 'Quotes' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-comments',
          hint: { key: 'bookwyrm:comments', label: 'Comments' },
        },
      ]

      expect(bookwyrmHandler.resolve(value, {})).toEqual(expected)
    })

    it('should prepend shelf feed for /user/{user}/books/{shelf}', () => {
      const value = 'https://books.example.com/user/mouse/books/read'
      const expected = [
        {
          uri: 'https://books.example.com/user/mouse/books/read/rss',
          hint: { key: 'bookwyrm:shelf', label: 'Shelf' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss',
          hint: { key: 'bookwyrm:activity', label: 'Activity' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-reviews',
          hint: { key: 'bookwyrm:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-quotes',
          hint: { key: 'bookwyrm:quotes', label: 'Quotes' },
        },
        {
          uri: 'https://books.example.com/user/mouse/rss-comments',
          hint: { key: 'bookwyrm:comments', label: 'Comments' },
        },
      ]

      expect(bookwyrmHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feeds of an install under a sub-path', () => {
      const value = 'https://example.com/books/user/mouse'
      const expected = [
        {
          uri: 'https://example.com/books/user/mouse/rss',
          hint: { key: 'bookwyrm:activity', label: 'Activity' },
        },
        {
          uri: 'https://example.com/books/user/mouse/rss-reviews',
          hint: { key: 'bookwyrm:reviews', label: 'Reviews' },
        },
        {
          uri: 'https://example.com/books/user/mouse/rss-quotes',
          hint: { key: 'bookwyrm:quotes', label: 'Quotes' },
        },
        {
          uri: 'https://example.com/books/user/mouse/rss-comments',
          hint: { key: 'bookwyrm:comments', label: 'Comments' },
        },
      ]

      expect(bookwyrmHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a page outside a user', () => {
      expect(bookwyrmHandler.resolve('https://books.example.com/about', {})).toHaveLength(0)
    })
  })
})
