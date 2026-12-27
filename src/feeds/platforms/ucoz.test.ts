import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { ucoz } from 'urlatlas'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isUcozHeaders, parseUcozUrl, ucozHandler } from './ucoz.js'

type UcozPage = ReturnType<typeof ucoz.pages.readUrl>

afterEach(() => {
  mock.restore()
})

describe('isUcozHeaders', () => {
  it('should return true for the uCoz site cookie', () => {
    const value = new Headers({
      'set-cookie': '8exampleuCoz=; path=/; expires=Fri, 04-Oct-2024 13:08:04 GMT; HttpOnly',
    })

    expect(isUcozHeaders(value)).toBe(true)
  })

  it('should return true for a site label with a hyphen', () => {
    const value = new Headers({ 'set-cookie': '4example-siteuCoz=; path=/' })

    expect(isUcozHeaders(value)).toBe(true)
  })

  it('should return true for a cookie with a letter prefix', () => {
    const value = new Headers({ 'set-cookie': 'oexampleuCoz=; path=/' })

    expect(isUcozHeaders(value)).toBe(true)
  })

  it('should return false for the cookie name without a prefix', () => {
    const value = new Headers({ 'set-cookie': 'uCoz=1; path=/' })

    expect(isUcozHeaders(value)).toBe(false)
  })

  it('should return false for other cookies', () => {
    const value = new Headers({ 'set-cookie': 'PHPSESSID=e08iumaf4ajv1q455kmrv78hb1; path=/' })

    expect(isUcozHeaders(value)).toBe(false)
  })
})

describe('parseUcozUrl', () => {
  it('should return undefined for a page of uCoz itself', () => {
    expect(parseUcozUrl('https://www.ucoz.ru/')).toBeUndefined()
  })
})

describe('ucozHandler', () => {
  describe('match', () => {
    const hostCases: Array<[boolean, string]> = [
      [true, 'https://example.ucoz.ru/news/'],
      [false, 'https://example.at.ua/'],
    ]

    it.each(hostCases)('should return %s for %s', (expected, url) => {
      expect(ucozHandler.match(url)).toBe(expected)
    })

    it('should return true for a custom domain with the uCoz cookie', () => {
      const headers = new Headers({ 'set-cookie': '8exampleuCoz=; path=/' })

      expect(ucozHandler.match('https://www.example.com/', { content: '', headers })).toBe(true)
    })

    it('should return true for a site on a free domain with the uCoz cookie', () => {
      const headers = new Headers({ 'set-cookie': '7exampleuCoz=; path=/' })

      expect(ucozHandler.match('https://example.at.ua/', { content: '', headers })).toBe(true)
    })

    it('should return false for a custom domain without the uCoz cookie', () => {
      const headers = new Headers({ 'set-cookie': 'PHPSESSID=e08iumaf4ajv1q455kmrv78hb1' })

      expect(ucozHandler.match('https://example.org/', { content: '', headers })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(ucozHandler.resolve('not-a-url')).toHaveLength(0)
    })

    it('should return the news feed for the home page', () => {
      const value = 'https://example.at.ua/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.at.ua/news/rss',
          hint: { key: 'ucoz:news', label: 'News' },
        },
      ]

      expect(ucozHandler.resolve(value)).toEqual(expected)
    })

    it('should return the module feed for a module page', () => {
      const value = 'https://example.ucoz.ru/publ/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ucoz.ru/publ/rss',
          hint: { key: 'ucoz:publ', label: 'Articles' },
        },
        {
          uri: 'https://example.ucoz.ru/news/rss',
          hint: { key: 'ucoz:news', label: 'News' },
        },
      ]

      expect(ucozHandler.resolve(value)).toEqual(expected)
    })

    it('should return the news feed for a page key without a feed', () => {
      const value = 'https://example.ucoz.ru/shop/'
      const shopPage: object = { key: 'shop', values: { host: 'example.ucoz.ru' } }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ucoz.ru/news/rss',
          hint: { key: 'ucoz:news', label: 'News' },
        },
      ]

      spyOn(ucoz.pages, 'readUrl').mockReturnValue(shopPage as UcozPage)

      expect(ucozHandler.resolve(value)).toEqual(expected)
    })

    it('should return the forum feed for the forum index', () => {
      const value = 'https://example.ucoz.ru/forum/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ucoz.ru/forum/rss',
          hint: { key: 'ucoz:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.ucoz.ru/news/rss',
          hint: { key: 'ucoz:news', label: 'News' },
        },
      ]

      expect(ucozHandler.resolve(value)).toEqual(expected)
    })

    it('should return the section and forum feeds for a topic page', () => {
      const value = 'https://example.at.ua/forum/108-107-1'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.at.ua/forum/108-0-0-37',
          hint: { key: 'ucoz:forum-section', label: 'Forum section' },
        },
        {
          uri: 'https://example.at.ua/forum/rss',
          hint: { key: 'ucoz:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.at.ua/news/rss',
          hint: { key: 'ucoz:news', label: 'News' },
        },
      ]

      expect(ucozHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the forum hint for the forum feed as section 0', () => {
      const value = 'https://example.ucoz.kz/forum/0-0-0-37'
      const expected: DiscoverUriHint = { key: 'ucoz:forum', label: 'Forum' }

      expect(ucozHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return no feed on the www host of a site', async () => {
      const value = 'http://www.example.ucoz.ru/news/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [ucozHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = []

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
