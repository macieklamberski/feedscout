import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { ximalayaHandler } from './ximalaya.js'

describe('ximalayaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.ximalaya.com/album/203355'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(ximalayaHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Ximalaya', () => {
      expect(ximalayaHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return XML feed URL for album page', () => {
      const value = 'https://www.ximalaya.com/album/203355'
      const expected = [
        {
          uri: 'https://www.ximalaya.com/album/203355.xml',
          hint: { key: 'ximalaya:album', label: 'Album' },
        },
      ]

      expect(ximalayaHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the album hint for an album feed on the bare host', () => {
      const value = 'https://ximalaya.com/album/13508172.xml'
      const expected: DiscoverUriHint = { key: 'ximalaya:album', label: 'Album' }

      expect(ximalayaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
