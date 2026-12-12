import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { sverigesRadioHandler } from './sverigesRadio.js'

describe('sverigesRadioHandler', () => {
  describe('match', () => {
    it('should match a Sveriges Radio URL', () => {
      expect(sverigesRadioHandler.match('https://sverigesradio.se/morgonpodden', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(sverigesRadioHandler.match('https://example.com/morgonpodden', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Sveriges Radio', () => {
      expect(sverigesRadioHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the program feed for a program page', () => {
      const value = 'https://sverigesradio.se/morgonpodden'
      const expected = [
        {
          uri: 'https://public-api.sr.se/rss/morgonpodden',
          hint: { key: 'sveriges-radio:program', label: 'Program' },
        },
      ]

      expect(sverigesRadioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the program feed for a legacy page with a program id', () => {
      const value = 'https://sverigesradio.se/sida/default.aspx?programid=1234'
      const expected = [
        {
          uri: 'https://api.sr.se/api/rss/program/1234',
          hint: { key: 'sveriges-radio:program', label: 'Program' },
        },
      ]

      expect(sverigesRadioHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the program hint for a program feed', () => {
      const value = 'https://api.sr.se/api/rss/program/12345'
      const expected: DiscoverUriHint = { key: 'sveriges-radio:program', label: 'Program' }

      expect(sverigesRadioHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('as a feed URL input', () => {
    it('should return a program feed with a format as given', async () => {
      const value = 'https://api.sr.se/api/rss/program/12345?format=145'
      const options = {
        ...defaultPlatformOptions,
        handlers: [sverigesRadioHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.sr.se/api/rss/program/12345?format=145',
          hint: { key: 'sveriges-radio:program-format', label: 'Program format' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
