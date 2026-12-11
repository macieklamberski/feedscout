import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { behanceHandler } from './behance.js'

describe('behanceHandler', () => {
  describe('match', () => {
    it('should match a Behance profile URL', () => {
      expect(behanceHandler.match('https://www.behance.net/johndoe', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(behanceHandler.match('https://example.com/behance', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed for user profile', () => {
      const value = 'https://www.behance.net/johndoe'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.behance.net/feeds/user?username=johndoe',
          hint: { key: 'behance:portfolio', label: 'Portfolio' },
        },
        {
          uri: 'https://www.behance.net/feeds/projects',
          hint: { key: 'behance:projects', label: 'Featured projects' },
        },
      ]

      expect(behanceHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured projects feed for homepage', () => {
      const value = 'https://www.behance.net/'
      const expected = [
        {
          uri: 'https://www.behance.net/feeds/projects',
          hint: { key: 'behance:projects', label: 'Featured projects' },
        },
      ]

      expect(behanceHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured projects feed for /galleries', () => {
      const value = 'https://www.behance.net/galleries'
      const expected = [
        {
          uri: 'https://www.behance.net/feeds/projects',
          hint: { key: 'behance:projects', label: 'Featured projects' },
        },
      ]

      expect(behanceHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured projects feed for /galleries with a capitalized galleries segment', () => {
      const value = 'https://www.behance.net/Galleries'
      const expected = [
        {
          uri: 'https://www.behance.net/feeds/projects',
          hint: { key: 'behance:projects', label: 'Featured projects' },
        },
      ]

      expect(behanceHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return featured projects feed for /galleries with trailing slash', () => {
      const value = 'https://www.behance.net/galleries/'
      const expected = [
        {
          uri: 'https://www.behance.net/feeds/projects',
          hint: { key: 'behance:projects', label: 'Featured projects' },
        },
      ]

      expect(behanceHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the portfolio hint for a portfolio feed without www', () => {
      const value = 'https://behance.net/feeds/user?username=angshnitul925b'
      const expected: DiscoverUriHint = { key: 'behance:portfolio', label: 'Portfolio' }

      expect(behanceHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return a portfolio feed without www as itself', async () => {
    const value = 'https://behance.net/feeds/user?username=angshnitul925b'
    const options = {
      ...defaultPlatformOptions,
      handlers: [behanceHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [
      {
        uri: 'https://behance.net/feeds/user?username=angshnitul925b',
        hint: { key: 'behance:portfolio', label: 'Portfolio' },
      },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should read the bare feeds path as a profile page', async () => {
    const value = 'https://www.behance.net/feeds'
    const options = {
      ...defaultPlatformOptions,
      handlers: [behanceHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [
      {
        uri: 'https://www.behance.net/feeds/user?username=feeds',
        hint: { key: 'behance:portfolio', label: 'Portfolio' },
      },
      {
        uri: 'https://www.behance.net/feeds/projects',
        hint: { key: 'behance:projects', label: 'Featured projects' },
      },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
