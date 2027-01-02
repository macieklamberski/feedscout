import { describe, expect, it } from 'bun:test'
import { discuzHandler, isDiscuzHtml } from './discuz.js'

const discuzHtml = '<meta name="generator" content="Discuz! X3.4" />'
const otherHtml = '<meta name="generator" content="phpBB">'
const discuz7Html = '<meta name="generator" content="Discuz! 7.2" />'
const discuz7ArchiverHtml = '<meta name="generator" content="Discuz! Archiver 7.2" />'
const discuz5Html = '<meta name="generator" content="Discuz! 5.5.0 with Templates 5.5.0" />'

describe('isDiscuzHtml', () => {
  it('should return true for the Discuz generator meta tag', () => {
    expect(isDiscuzHtml(discuzHtml)).toBe(true)
  })

  it('should return false for another forum platform', () => {
    expect(isDiscuzHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isDiscuzHtml('')).toBe(false)
  })
})

describe('discuzHandler', () => {
  describe('match', () => {
    it('should match a Discuz page', () => {
      const isMatch = discuzHandler.match('https://example.com/forum-22-1.html', {
        content: discuzHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should match an install without the generator by the salt key cookie', () => {
      const value = 'https://example.com/forum-22-1.html'
      const headers = new Headers({ 'set-cookie': 'K1VB_e732_saltkey=abc; path=/; HttpOnly' })

      expect(discuzHandler.match(value, { content: '<html></html>', headers })).toBe(true)
    })

    it('should not match a cookie that only contains the salt key suffix', () => {
      const value = 'https://example.com/forum-22-1.html'
      const headers = new Headers({ 'set-cookie': 'session=a_saltkey; path=/' })

      expect(discuzHandler.match(value, { content: '<html></html>', headers })).toBe(false)
    })

    it('should not match without content', () => {
      expect(discuzHandler.match('https://example.com/forum-22-1.html')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(discuzHandler.resolve('not-a-url')).toHaveLength(0)
    })

    it('should return the board and site feeds for a board path', () => {
      const value = 'https://example.com/forum-22-1.html'
      const expected = [
        {
          uri: 'https://example.com/forum.php?mod=rss&fid=22&auth=0',
          hint: { key: 'discuz:board', label: 'Board' },
        },
        {
          uri: 'https://example.com/forum.php?mod=rss',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value)).toEqual(expected)
    })

    it('should return the forum.php feeds from a Discuz! X install directory', () => {
      const value = 'https://example.com/forum/forum-32-1.html'
      const expected = [
        {
          uri: 'https://example.com/forum/forum.php?mod=rss&fid=32&auth=0',
          hint: { key: 'discuz:board', label: 'Board' },
        },
        {
          uri: 'https://example.com/forum/forum.php?mod=rss',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value, { content: discuzHtml })).toEqual(expected)
    })

    it('should return the blog and site feeds for the space of a member', () => {
      const value = 'https://example.com/forum/home.php?mod=space&uid=12'
      const expected = [
        {
          uri: 'https://example.com/forum/home.php?mod=rss&uid=12',
          hint: { key: 'discuz:blog', label: 'Blog' },
        },
        {
          uri: 'https://example.com/forum/forum.php?mod=rss',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value, { content: discuzHtml })).toEqual(expected)
    })

    it('should return only the rss.php site feed for the space of a Discuz! 7 member', () => {
      const value = 'http://example.com/space-uid-12.html'
      const expected = [
        {
          uri: 'http://example.com/rss.php?auth=0',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value, { content: discuz7Html })).toEqual(expected)
    })

    it('should return the rss.php site feed from a Discuz! 7 archiver page', () => {
      const value = 'http://example.com/archiver/'
      const expected = [
        {
          uri: 'http://example.com/rss.php?auth=0',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value, { content: discuz7ArchiverHtml })).toEqual(expected)
    })

    it('should return the rss.php feeds for a Discuz! 7 board page', () => {
      const value = 'http://example.com/forumdisplay.php?fid=113'
      const expected = [
        {
          uri: 'http://example.com/rss.php?fid=113&auth=0',
          hint: { key: 'discuz:board', label: 'Board' },
        },
        {
          uri: 'http://example.com/rss.php?auth=0',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value, { content: discuz7Html })).toEqual(expected)
    })

    it('should return the rss.php feeds for a Discuz! 5 board page', () => {
      const value = 'http://example.com/bbs/forumdisplay.php?fid=27'
      const expected = [
        {
          uri: 'http://example.com/bbs/rss.php?fid=27&auth=0',
          hint: { key: 'discuz:board', label: 'Board' },
        },
        {
          uri: 'http://example.com/bbs/rss.php?auth=0',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value, { content: discuz5Html })).toEqual(expected)
    })

    it('should return only the site feed without a board id', () => {
      const value = 'https://example.com/'
      const expected = [
        {
          uri: 'https://example.com/forum.php?mod=rss',
          hint: { key: 'discuz:site', label: 'Site' },
        },
      ]

      expect(discuzHandler.resolve(value)).toEqual(expected)
    })
  })
})
