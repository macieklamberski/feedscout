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

    it('should not match the www host', () => {
      expect(reformalHandler.match('https://www.reformal.ru/', {})).toBe(false)
    })

    it('should not match the apex domain', () => {
      expect(reformalHandler.match('https://reformal.ru/', {})).toBe(false)
    })

    it('should not match the idea.informer.com host', () => {
      expect(reformalHandler.match('https://idea.informer.com/', {})).toBe(false)
    })

    it('should not match the www host of idea.informer.com', () => {
      expect(reformalHandler.match('https://www.idea.informer.com/', {})).toBe(false)
    })

    it('should not match a nested subdomain', () => {
      expect(reformalHandler.match('https://ideas.example.reformal.ru/', {})).toBe(false)
    })

    it('should not match another informer.com host', () => {
      expect(reformalHandler.match('https://example.informer.com/', {})).toBe(false)
    })

    it('should not match another host', () => {
      expect(reformalHandler.match('https://example.com/', {})).toBe(false)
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

    it('should return the feedback feed for an idea.informer.com project', () => {
      const value = 'https://example.idea.informer.com/'
      const expected = [
        {
          uri: 'https://example.idea.informer.com/proj/rss',
          hint: { key: 'reformal:feedback', label: 'Feedback' },
        },
      ]

      expect(reformalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feedback feed regardless of path', () => {
      const value = 'https://example.reformal.ru/proj/?ia=123456'
      const expected = [
        {
          uri: 'https://example.reformal.ru/proj/rss',
          hint: { key: 'reformal:feedback', label: 'Feedback' },
        },
      ]

      expect(reformalHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the scheme of an http project page', () => {
      const value = 'http://example.reformal.ru/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.reformal.ru/proj/rss',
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
