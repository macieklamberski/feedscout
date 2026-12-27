import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { librivoxHandler } from './librivox.js'

const audiobookHtml = `
  <dd><a href="itpc://librivox.org/rss/253" class="book-download-btn">iTunes</a></dd>
  <dd><a href="https://librivox.org/rss/253" class="book-download-btn">RSS</a></dd>
`

describe('librivoxHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://librivox.org/pride-and-prejudice-by-jane-austen/'],
      [false, 'https://example.com/pride-and-prejudice-by-jane-austen/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(librivoxHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the audiobook feed', () => {
      const value = 'https://librivox.org/pride-and-prejudice-by-jane-austen/'
      const expected = [
        {
          uri: 'https://librivox.org/rss/253',
          hint: { key: 'librivox:audiobook', label: 'Audiobook' },
        },
        {
          uri: 'https://librivox.org/rss/latest_releases',
          hint: { key: 'librivox:latest', label: 'New releases' },
        },
      ]

      expect(librivoxHandler.resolve(value, { content: audiobookHtml })).toEqual(expected)
    })

    it('should return the new releases feed for an audiobook page without content', () => {
      const value = 'https://librivox.org/pride-and-prejudice-by-jane-austen/'
      const expected = [
        {
          uri: 'https://librivox.org/rss/latest_releases',
          hint: { key: 'librivox:latest', label: 'New releases' },
        },
      ]

      expect(librivoxHandler.resolve(value)).toEqual(expected)
    })

    it('should return the new releases feed for a page that is no audiobook', () => {
      const value = 'https://librivox.org/author/85'
      const expected = [
        {
          uri: 'https://librivox.org/rss/latest_releases',
          hint: { key: 'librivox:latest', label: 'New releases' },
        },
      ]

      expect(librivoxHandler.resolve(value, { content: audiobookHtml })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the hint for an audiobook feed', () => {
      const value = 'https://librivox.org/rss/12345'
      const expected: DiscoverUriHint = { key: 'librivox:audiobook', label: 'Audiobook' }

      expect(librivoxHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
