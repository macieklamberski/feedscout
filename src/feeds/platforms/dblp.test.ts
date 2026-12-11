import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { dblpHandler } from './dblp.js'

describe('dblpHandler', () => {
  describe('match', () => {
    it('should match a dblp page', () => {
      const value = 'https://dblp.org/rec/conf/igarss/HuTJZY23'

      expect(dblpHandler.match(value, {})).toBe(true)
    })

    it('should not match other hosts', () => {
      const value = 'https://example.com/rec/conf/igarss/HuTJZY23'

      expect(dblpHandler.match(value, {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the venue feed for a record page', () => {
      const value = 'https://dblp.org/rec/conf/igarss/HuTJZY23'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://dblp.org/feed/streams/conf/igarss.rss',
          hint: { key: 'dblp:venue', label: 'Venue' },
        },
      ]

      expect(dblpHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the person feed for a person page', () => {
      const value = 'https://dblp.org/pid/10/3248.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://dblp.org/pid/10/3248.rss',
          hint: { key: 'dblp:person', label: 'Person' },
        },
      ]

      expect(dblpHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the updates feed for any other page', () => {
      const value = 'https://dblp.org/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://dblp.org/feed/new.rss',
          hint: { key: 'dblp:updates', label: 'New issues and volumes' },
        },
      ]

      expect(dblpHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the updates feed for the venue type index', () => {
      const value = 'https://dblp.org/db/conf/index.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://dblp.org/feed/new.rss',
          hint: { key: 'dblp:updates', label: 'New issues and volumes' },
        },
      ]

      expect(dblpHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a page on another host', () => {
      const value = 'https://example.com/'

      expect(dblpHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the venue hint for a venue feed', () => {
      const value = 'https://dblp.org/feed/streams/conf/igarss.rss'
      const expected: DiscoverUriHint = { key: 'dblp:venue', label: 'Venue' }

      expect(dblpHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the person hint for a person feed', () => {
      const value = 'https://dblp.org/pid/10/3248.rss'
      const expected: DiscoverUriHint = { key: 'dblp:person', label: 'Person' }

      expect(dblpHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the updates hint for the updates feed', () => {
      const value = 'https://dblp.org/feed/new.rss'
      const expected: DiscoverUriHint = { key: 'dblp:updates', label: 'New issues and volumes' }

      expect(dblpHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
