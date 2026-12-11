import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isOcnkHtml, ocnkHandler } from './ocnk.js'

const pcScriptHtml = `
  <script
    type="text/javascript"
    src="https://www.example.com/res/css172/js/ocnk.js?1401845513"
  ></script>
`
const responsiveScriptHtml = `
  <script src="https://www.example.com/res/touch003/js/pack/ocnk-min.js?1613362007"></script>
`

describe('isOcnkHtml', () => {
  it('should return true for the PC template cart script', () => {
    expect(isOcnkHtml(pcScriptHtml)).toBe(true)
  })

  it('should return true for the responsive template cart script', () => {
    expect(isOcnkHtml(responsiveScriptHtml)).toBe(true)
  })

  it('should return false for another script under /res/', () => {
    const value = '<script src="https://www.example.com/res/touch003/js/jquery.min.js"></script>'

    expect(isOcnkHtml(value)).toBe(false)
  })

  it('should return false for the cart script outside the root /res/ folder', () => {
    const value = '<script src="/shop/res/touch003/js/pack/ocnk-min.js"></script>'

    expect(isOcnkHtml(value)).toBe(false)
  })

  it('should return false for a file that only starts with the cart script name', () => {
    const value = '<script src="https://www.example.com/res/css172/js/ocnk.json"></script>'

    expect(isOcnkHtml(value)).toBe(false)
  })
})

describe('ocnkHandler', () => {
  describe('match', () => {
    it('should match a shop subdomain', () => {
      expect(ocnkHandler.match('https://example.ocnk.net/', {})).toBe(true)
    })

    it('should not match a nested subdomain or the apex domain', () => {
      expect(ocnkHandler.match('https://a.example.ocnk.net/', {})).toBe(false)
      expect(ocnkHandler.match('https://ocnk.net/', {})).toBe(false)
    })

    it('should not match another host', () => {
      expect(ocnkHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should match a custom domain carrying the cart script', () => {
      expect(ocnkHandler.match('https://www.example.com/', { content: responsiveScriptHtml })).toBe(
        true,
      )
    })

    it('should not match the www host carrying the cart script', () => {
      expect(ocnkHandler.match('https://www.ocnk.net/', { content: responsiveScriptHtml })).toBe(
        false,
      )
    })
  })

  describe('resolve', () => {
    it('should return empty array for the www host', () => {
      expect(ocnkHandler.resolve('https://www.ocnk.net/', {})).toHaveLength(0)
    })

    it('should return the products feed for a shop', () => {
      const value = 'https://example.ocnk.net/product/24'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ocnk.net/rss/rss.php',
          hint: { key: 'ocnk:products', label: 'Products', format: 'rdf' },
        },
      ]

      expect(ocnkHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the feed under the page scheme for a shop page on http', () => {
      const value = 'http://example.ocnk.net/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.ocnk.net/rss/rss.php',
          hint: { key: 'ocnk:products', label: 'Products', format: 'rdf' },
        },
      ]

      expect(ocnkHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the products feed on the origin for a custom domain', () => {
      const value = 'https://www.example.com/product/24'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.example.com/rss/rss.php',
          hint: { key: 'ocnk:products', label: 'Products', format: 'rdf' },
        },
      ]

      expect(ocnkHandler.resolve(value, { content: pcScriptHtml })).toEqual(expected)
    })

    it('should keep the http origin for a custom domain', () => {
      const value = 'http://www.example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.example.com/rss/rss.php',
          hint: { key: 'ocnk:products', label: 'Products', format: 'rdf' },
        },
      ]

      expect(ocnkHandler.resolve(value, { content: pcScriptHtml })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the products hint for the products feed', () => {
      const value = 'https://example.ocnk.net/rss/rss.php'
      const expected: DiscoverUriHint = { key: 'ocnk:products', label: 'Products', format: 'rdf' }

      expect(ocnkHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('through discoverUrisFromPlatform', () => {
    it('should return the products feed as itself', async () => {
      const value = 'https://example.ocnk.net/rss/rss.php'
      const options = {
        ...defaultPlatformOptions,
        handlers: [ocnkHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'ocnk:products', label: 'Products', format: 'rdf' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
