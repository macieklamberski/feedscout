import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { travellerspointHandler } from './travellerspoint.js'

describe('travellerspointHandler', () => {
  describe('match', () => {
    it('should match a blog subdomain', () => {
      expect(travellerspointHandler.match('https://alicetravels.travellerspoint.com/', {})).toBe(
        true,
      )
    })

    it('should not match the site host', () => {
      expect(travellerspointHandler.match('https://www.travellerspoint.com/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Travellerspoint', () => {
      expect(travellerspointHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the Atom feed for a blog', () => {
      const value = 'https://alicetravels.travellerspoint.com/426/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alicetravels.travellerspoint.com/atom.xml',
          hint: { key: 'travellerspoint:posts', label: 'Posts' },
        },
      ]

      expect(travellerspointHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the rss.xml blog feed', () => {
      const value = 'https://alicetravels.travellerspoint.com/rss.xml'
      const expected: DiscoverUriHint = { key: 'travellerspoint:posts', label: 'Posts' }

      expect(travellerspointHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the rss.xml blog feed as itself', async () => {
      const value = 'https://alicetravels.travellerspoint.com/rss.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [travellerspointHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'travellerspoint:posts', label: 'Posts' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
