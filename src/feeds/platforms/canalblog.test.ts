import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { canalblogHandler } from './canalblog.js'

describe('canalblogHandler', () => {
  describe('match', () => {
    it('should match a blog URL', () => {
      expect(canalblogHandler.match('https://alice.canalblog.com/', {})).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(canalblogHandler.match('https://example.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the posts feed for blog', () => {
      const value = 'https://alice.canalblog.com/archives/2024/05/19/12345678.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.canalblog.com/rss',
          hint: { key: 'canalblog:posts', label: 'Posts' },
        },
      ]

      expect(canalblogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a URL outside Canalblog', () => {
      expect(canalblogHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts key for the posts feed', () => {
      const value = 'https://alice.canalblog.com/rss'
      const expected: DiscoverUriHint = { key: 'canalblog:posts', label: 'Posts' }

      expect(canalblogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('discoverUrisFromPlatform', () => {
    it('should return the posts feed as itself', async () => {
      const value = 'https://alice.canalblog.com/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [canalblogHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.canalblog.com/rss',
          hint: { key: 'canalblog:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
