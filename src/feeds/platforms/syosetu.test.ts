import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { syosetuHandler } from './syosetu.js'

describe('syosetuHandler', () => {
  describe('match', () => {
    it('should match an author page', () => {
      expect(syosetuHandler.match('https://mypage.syosetu.com/135790/', {})).toBe(true)
    })

    it('should not match a novel page', () => {
      expect(syosetuHandler.match('https://ncode.syosetu.com/n4830bu/', {})).toBe(false)
    })

    it('should not match an author host without an id', () => {
      expect(syosetuHandler.match('https://mypage.syosetu.com/', {})).toBe(false)
    })

    it('should not match a writer id with a letter', () => {
      expect(syosetuHandler.match('https://mypage.syosetu.com/372556abc/', {})).toBe(false)
    })

    it('should not match invalid URLs', () => {
      expect(syosetuHandler.match('not-a-url', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Syosetu', () => {
      expect(syosetuHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the author, activity and all novels feeds', () => {
      const value = 'https://mypage.syosetu.com/135790/'
      const expected = [
        {
          uri: 'https://api.syosetu.com/writernovel/135790.Atom',
          hint: { key: 'syosetu:author', label: 'Author' },
        },
        {
          uri: 'https://api.syosetu.com/writer/135790.Atom',
          hint: { key: 'syosetu:activity', label: 'Activity' },
        },
        {
          uri: 'https://api.syosetu.com/allnovel.Atom',
          hint: { key: 'syosetu:all-novels', label: 'All novels' },
        },
      ]

      expect(syosetuHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return an empty array without an author id', () => {
      expect(syosetuHandler.resolve('https://mypage.syosetu.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the author hint for an author feed', () => {
      const value = 'https://api.syosetu.com/writernovel/12345.Atom'
      const expected: DiscoverUriHint = { key: 'syosetu:author', label: 'Author' }

      expect(syosetuHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('as a feed URL input', () => {
    it('should return an author feed as given', async () => {
      const value = 'https://api.syosetu.com/writernovel/12345.Atom'
      const options = {
        ...defaultPlatformOptions,
        handlers: [syosetuHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'syosetu:author', label: 'Author' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
