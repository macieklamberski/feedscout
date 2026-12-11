import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isProboardsHtml, proboardsHandler } from './proboards.js'

const coreScriptHtml = `
  <script
    type="text/javascript"
    src="//storage.proboards.com/forum/js/proboards.combined_1144.js"
  ></script>
`

describe('isProboardsHtml', () => {
  it('should return true for the core script on storage.proboards.com', () => {
    expect(isProboardsHtml(coreScriptHtml)).toBe(true)
  })

  it('should return true for the core script on storage.forums.net', () => {
    const value = `
      <script
        type="text/javascript"
        src="//storage.forums.net/forum/js/proboards.combined_1046.js"
      ></script>
    `

    expect(isProboardsHtml(value)).toBe(true)
  })

  it('should return false for another page', () => {
    expect(isProboardsHtml('<script src="https://example.com/app.js"></script>')).toBe(false)
  })
})

describe('proboardsHandler', () => {
  describe('match', () => {
    it('should return true for a forum', () => {
      expect(proboardsHandler.match('https://example.proboards.com/', {})).toBe(true)
    })

    it('should return false for another host', () => {
      expect(proboardsHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should return true for a custom domain carrying the core script', () => {
      const isMatch = proboardsHandler.match('https://forum.example.com/', {
        content: coreScriptHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should return false for www.proboards.com carrying the core script', () => {
      const isMatch = proboardsHandler.match('https://www.proboards.com/', {
        content: coreScriptHtml,
      })

      expect(isMatch).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for the apex domain', () => {
      expect(proboardsHandler.resolve('https://proboards.com/', {})).toHaveLength(0)
    })

    it('should return empty array for a nested subdomain', () => {
      expect(proboardsHandler.resolve('https://forum.example.proboards.com/', {})).toHaveLength(0)
    })

    it('should return empty array for the www host', () => {
      expect(proboardsHandler.resolve('https://www.proboards.com/', {})).toHaveLength(0)
    })

    it('should return the posts feed for a forum page', () => {
      const value = 'https://example.proboards.com/board/15/general-board'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.proboards.com/rss/public',
          hint: { key: 'proboards:posts', label: 'Posts' },
        },
      ]

      expect(proboardsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the posts feed for a forum on a custom domain', () => {
      const value = 'https://forum.example.com/thread/71771/introductions'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://forum.example.com/rss/public',
          hint: { key: 'proboards:posts', label: 'Posts' },
        },
      ]

      expect(proboardsHandler.resolve(value, { content: coreScriptHtml })).toEqual(expected)
    })

    it('should return the posts feed under the page scheme for a forum opened over http', () => {
      const value = 'http://example.freeforums.net/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.freeforums.net/rss/public',
          hint: { key: 'proboards:posts', label: 'Posts' },
        },
      ]

      expect(proboardsHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep http for the posts feed of a custom domain opened over http', () => {
      const value = 'http://forum.example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://forum.example.com/rss/public',
          hint: { key: 'proboards:posts', label: 'Posts' },
        },
      ]

      expect(proboardsHandler.resolve(value, { content: coreScriptHtml })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed on freeforums.net', () => {
      const value = 'https://example.freeforums.net/rss/public'
      const expected: DiscoverUriHint = { key: 'proboards:posts', label: 'Posts' }

      expect(proboardsHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a posts feed on boards.net as itself', async () => {
      const value = 'https://example.boards.net/rss/public'
      const options = {
        ...defaultPlatformOptions,
        handlers: [proboardsHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.boards.net/rss/public',
          hint: { key: 'proboards:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
