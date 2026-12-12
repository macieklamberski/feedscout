import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { reformalHandler } from './reformal.js'

describe('reformalHandler', () => {
  describe('match', () => {
    it('should match a project subdomain', () => {
      expect(reformalHandler.match('https://example.reformal.ru/', {})).toBe(true)
    })

    it('should not match another informer.com host', () => {
      expect(reformalHandler.match('https://example.informer.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the feedback feed for a reformal.ru project', () => {
      const value = 'https://example.reformal.ru/'
      const expected = [
        {
          uri: 'https://example.reformal.ru/proj/rss',
          hint: { key: 'reformal:feedback', label: 'Feedback' },
        },
      ]

      expect(reformalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a URL outside Reformal', () => {
      expect(reformalHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the feedback hint for a feedback feed on idea.informer.com', () => {
      const value = 'https://example.idea.informer.com/proj/rss'
      const expected: DiscoverUriHint = { key: 'reformal:feedback', label: 'Feedback' }

      expect(reformalHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feedback feed with an idea id as itself', async () => {
      const value = 'http://example.reformal.ru/proj/rss?ia=12345'
      const options = {
        ...defaultPlatformOptions,
        handlers: [reformalHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.reformal.ru/proj/rss?ia=12345',
          hint: { key: 'reformal:feedback', label: 'Feedback' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
