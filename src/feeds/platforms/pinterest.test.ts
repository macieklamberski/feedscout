import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { PinterestUrl } from './pinterest.js'
import { parsePinterestUrl, pinterestHandler } from './pinterest.js'

describe('parsePinterestUrl', () => {
  it('should return the user for a profile page', () => {
    const expected: PinterestUrl = { kind: 'user', username: 'nasa' }

    expect(parsePinterestUrl('https://www.pinterest.com/nasa')).toEqual(expected)
  })

  it('should return the user for a country label host', () => {
    const expected: PinterestUrl = { kind: 'user', username: 'nasa' }

    expect(parsePinterestUrl('https://uk.pinterest.com/nasa/')).toEqual(expected)
  })

  it('should return undefined for a subdomain that is no country label', () => {
    expect(parsePinterestUrl('https://help.pinterest.com/nasa/')).toBeUndefined()
  })

  it('should return the tab for a user subpage', () => {
    const expected: PinterestUrl = { kind: 'tab', username: 'nasa' }

    expect(parsePinterestUrl('https://www.pinterest.com/nasa/pins')).toEqual(expected)
  })

  it('should return the board for a board page', () => {
    const expected: PinterestUrl = { kind: 'board', username: 'nasa', board: 'mars' }

    expect(parsePinterestUrl('https://www.pinterest.com/nasa/mars')).toEqual(expected)
  })
})

describe('pinterestHandler', () => {
  describe('match', () => {
    it('should match a Pinterest URL', () => {
      expect(pinterestHandler.match('https://www.pinterest.com/nasa')).toBe(true)
    })

    it('should not match another host', () => {
      expect(pinterestHandler.match('https://example.com/pinterest')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return user feed for profile page', () => {
      const value = 'https://www.pinterest.com/nasa'
      const expected = [
        {
          uri: 'https://www.pinterest.com/nasa/feed.rss',
          hint: { key: 'pinterest:pins', label: 'Pins' },
        },
      ]

      expect(pinterestHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a board as the page writes it', async () => {
      const value = 'https://www.pinterest.com/nasa/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.pinterest.com/nasa/c+plus.rss',
        hint: { key: 'pinterest:board', label: 'Board' },
      }
      const [boardFeed] = await pinterestHandler.resolve(value)

      expect(boardFeed).toEqual(expected)
    })

    it('should return an https user feed for an http profile page', () => {
      const value = 'http://www.pinterest.com/nasa'
      const expected = [
        {
          uri: 'https://www.pinterest.com/nasa/feed.rss',
          hint: { key: 'pinterest:pins', label: 'Pins' },
        },
      ]

      expect(pinterestHandler.resolve(value)).toEqual(expected)
    })

    it('should return board feed for /{user}/{board}', () => {
      const value = 'https://www.pinterest.com/nasa/mars'
      const expected = [
        {
          uri: 'https://www.pinterest.com/nasa/mars.rss',
          hint: { key: 'pinterest:board', label: 'Board' },
        },
      ]

      expect(pinterestHandler.resolve(value)).toEqual(expected)
    })

    it('should return user feed for pins page', () => {
      const value = 'https://www.pinterest.com/nasa/pins'
      const expected = [
        {
          uri: 'https://www.pinterest.com/nasa/feed.rss',
          hint: { key: 'pinterest:pins', label: 'Pins' },
        },
      ]

      expect(pinterestHandler.resolve(value)).toEqual(expected)
    })

    it('should return the user feed on www for a country label host', () => {
      const value = 'https://uk.pinterest.com/nasa/'
      const expected = [
        {
          uri: 'https://www.pinterest.com/nasa/feed.rss',
          hint: { key: 'pinterest:pins', label: 'Pins' },
        },
      ]

      expect(pinterestHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for homepage', () => {
      const value = 'https://www.pinterest.com/'

      expect(pinterestHandler.resolve(value)).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the pins hint for a pins feed on a country label host', () => {
      const value = 'https://uk.pinterest.com/pinterest/feed.rss'
      const expected: DiscoverUriHint = { key: 'pinterest:pins', label: 'Pins' }

      expect(pinterestHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return a pins feed on a country label host as itself', async () => {
    const value = 'https://uk.pinterest.com/pinterest/feed.rss'
    const options = {
      ...defaultPlatformOptions,
      handlers: [pinterestHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [
      { uri: value, hint: { key: 'pinterest:pins', label: 'Pins' } },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
