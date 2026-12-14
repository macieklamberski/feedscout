import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { createReadLink } from '../../common/utils.js'
import { defaultPlatformOptions } from '../defaults.js'
import { estrankyHandler, isEstrankyHtml } from './estranky.js'

const customDomainPage = `
  <link
    rel="stylesheet"
    href="https://s3a.estranky.cz/css/d1000000011.css?nc=1910677575"
    type="text/css"
  />
  <script
    type="text/javascript"
    src="https://s3c.estranky.cz/js/ui.js?nc=1"
    id="index_script"
  ></script>
`

describe('isEstrankyHtml', () => {
  it('should return true for a page loading the estranky.cz assets', () => {
    expect(isEstrankyHtml(customDomainPage)).toBe(true)
  })

  it('should return true for a page loading only the estranky.sk script', () => {
    const value = '<script src="https://s3c.estranky.sk/js/ui.js?nc=1"></script>'

    expect(isEstrankyHtml(value)).toBe(true)
  })

  it('should return true for a page loading the eoldal.hu assets', () => {
    const value = `
      <link
        rel="stylesheet"
        href="https://s3a.eoldal.hu/css/d1000000021.css?nc=421749158"
        type="text/css"
      />
      <script
        type="text/javascript"
        src="https://s3c.eoldal.hu/js/ui.js?nc=1"
        id="index_script"
      ></script>
    `

    expect(isEstrankyHtml(value)).toBe(true)
  })

  it('should return false for a saved copy loading the eoldal.hu assets by a relative path', () => {
    const url = 'https://example.com/'
    const value = `
      <link
        rel="stylesheet"
        href="s3a.eoldal.hu/css/d1000000024e444.css?nc=1551285673"
        type="text/css"
      />
      <script
        type="text/javascript"
        src="s3c.eoldal.hu/js/uia1a0.js?nc=1"
      ></script>
    `

    expect(isEstrankyHtml(value, createReadLink(url, undefined))).toBe(false)
  })

  it('should return false for a page linking the Estranky home page', () => {
    const value = '<a href="https://www.estranky.cz/">Estránky.cz</a>'

    expect(isEstrankyHtml(value)).toBe(false)
  })

  it('should return false for a page with an image from the asset host', () => {
    const value = '<img src="https://s3a.estranky.cz/img/logo.png">'

    expect(isEstrankyHtml(value)).toBe(false)
  })
})

describe('estrankyHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.estranky.cz/'],
      [false, 'https://www.estranky.cz/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(estrankyHandler.match(url)).toBe(expected)
    })

    it('should return true for a custom domain loading the Estranky assets', () => {
      expect(estrankyHandler.match('https://www.example.com/', { content: customDomainPage })).toBe(
        true,
      )
    })

    it('should return false for a custom domain without the Estranky assets', () => {
      expect(estrankyHandler.match('https://www.example.com/', { content: '<html></html>' })).toBe(
        false,
      )
    })
  })

  describe('resolve', () => {
    it('should return the site feeds', () => {
      const value = 'https://example.estranky.sk/clanky/fkd-a/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.estranky.sk/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://example.estranky.sk/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://example.estranky.sk/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the scheme and host of an http www site page', () => {
      const value = 'http://www.example.estranky.cz/clanky/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://www.example.estranky.cz/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'http://www.example.estranky.cz/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'http://www.example.estranky.cz/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'http://www.example.estranky.cz/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'http://www.example.estranky.cz/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value)).toEqual(expected)
    })

    it('should return the site feeds on a custom domain', () => {
      const value = 'https://www.example.com/fotoalbum/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.example.com/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://www.example.com/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://www.example.com/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://www.example.com/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://www.example.com/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value, { content: customDomainPage })).toEqual(expected)
    })

    it('should return the slice feeds on the subdomain the page links', () => {
      const value = 'https://www.example.com/'
      const content = `
        <a
          rel="feedurl"
          href="https://example.estranky.sk/rss/slices/l/homepage/data.xml"
        >
      `
      const expected = [
        {
          uri: 'https://www.example.com/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://www.example.com/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://www.example.com/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should match the feedurl rel in another case', () => {
      const value = 'https://www.example.com/'
      const content = `
        <a
          rel="Feedurl"
          href="https://example.estranky.sk/rss/slices/l/homepage/data.xml"
        >
      `
      const expected = [
        {
          uri: 'https://www.example.com/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://www.example.com/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://www.example.com/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should ignore a slice link outside the Estranky domains', () => {
      const value = 'https://www.example.com/'
      const content = `
        <a
          rel="feedurl"
          href="https://www.example.org/rss/slices/l/homepage/data.xml"
        >
      `
      const expected = [
        {
          uri: 'https://www.example.com/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://www.example.com/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://www.example.com/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://www.example.com/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://www.example.com/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should keep the slice feeds on the origin of an eOldal page', () => {
      const value = 'https://www.example.com/'
      const content = `
        <a
          rel="feedurl"
          href="https://example.eoldal.hu/rss/slices/l/homepage/data.xml"
        >
      `
      const expected = [
        {
          uri: 'https://www.example.com/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://www.example.com/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://www.example.com/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://www.example.com/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://www.example.com/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should ignore an Estranky link that is not the slice link', () => {
      const value = 'https://www.example.com/'
      const content = `
        <a href="http://www.estranky.sk/">Estranky</a>
        <a
          rel="feedurl"
          href="https://example.estranky.sk/rss/slices/l/homepage/data.xml"
        >
      `
      const expected = [
        {
          uri: 'https://www.example.com/rss/articles/data.xml',
          hint: { key: 'estranky:posts', label: 'Posts' },
        },
        {
          uri: 'https://www.example.com/rss/photos/data.xml',
          hint: { key: 'estranky:photos', label: 'Photos' },
        },
        {
          uri: 'https://www.example.com/rss/comments/data.xml',
          hint: { key: 'estranky:comments', label: 'Comments' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
        {
          uri: 'https://example.estranky.sk/rss/slices/l/photos/data.xml',
          hint: { key: 'estranky:photos-slice', label: 'Photo album (Web Slice)' },
        },
      ]

      expect(estrankyHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return an empty array for a url that does not parse', () => {
      const value = 'http://['

      expect(estrankyHandler.resolve(value)).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a posts feed under photos.xml', () => {
      const value = 'https://example.estranky.cz/rss/articles/photos.xml'
      const expected: DiscoverUriHint = { key: 'estranky:posts', label: 'Posts' }

      expect(estrankyHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a home page slice feed as itself', async () => {
      const value = 'http://example.estranky.cz/rss/slices/l/homepage/data.xml'
      const options = {
        ...defaultPlatformOptions,
        handlers: [estrankyHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.estranky.cz/rss/slices/l/homepage/data.xml',
          hint: { key: 'estranky:homepage-slice', label: 'Home page (Web Slice)' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
