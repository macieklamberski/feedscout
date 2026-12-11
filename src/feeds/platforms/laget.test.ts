import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isLagetHtml, lagetHandler } from './laget.js'

const classicPage = `
  <link
    rel="preload"
    as="font"
    href="https://g-content.laget.se/Public/Font/fontawesome-webfont.woff?v=3.2.1"
    type="font/woff2"
    crossorigin
  />
  <link
    rel="stylesheet"
    href="https://g-content.laget.se/Public/Css/site-blessed-702adedac2.css"
  >
  <script src="https://g-content.laget.se/Public/Scripts/vendor/lazysizes.min.js" async></script>
`

const scriptShellPage = `
  <script>
    window.initialData = {
      "clubUrlName": "ExempelIK",
      "isCustomDomain": true
    };
  </script>
  <script
    type="module"
    src="https://g-content.laget.se/Public/Frontend/index-c1d1486059.js"
  ></script>
  <link
    rel="stylesheet"
    href="https://g-content.laget.se/Public/Frontend/index-dda9261ce6.css"
  />
  <div id="root"></div>
`

describe('isLagetHtml', () => {
  it('should return true for a classic club page', () => {
    expect(isLagetHtml(classicPage)).toBe(true)
  })

  it('should return true for a script shell club page', () => {
    expect(isLagetHtml(scriptShellPage)).toBe(true)
  })

  it('should return true for a club page loading assets from another content host', () => {
    const value = `
      <link
        rel="stylesheet"
        href="https://b-content.laget.se/Public/Css/site-blessed-blessed1-d6846901aa.css"
      >
    `

    expect(isLagetHtml(value)).toBe(true)
  })

  it('should return false for a page with an ad linking a domain ending in laget.se', () => {
    const value = `
      <a
        class="sa-ad-sidebar__item sa-ad-sidebar__item--framed"
        href="https://www.snickeribolaget.se"
        target="_blank"
        rel="noopener"
        title="Snickeribolaget"
      ></a>
    `

    expect(isLagetHtml(value)).toBe(false)
  })

  it('should return false for a stylesheet on a domain ending in laget.se', () => {
    const value = '<link rel="stylesheet" href="https://www.snickeribolaget.se/css/site.css">'

    expect(isLagetHtml(value)).toBe(false)
  })

  it('should return false for a page with an image from the asset host', () => {
    const value = '<img src="https://g-content.laget.se/Images/Global/defaultAlbum_large.gif">'

    expect(isLagetHtml(value)).toBe(false)
  })
})

describe('lagetHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.laget.se/ExempelIF-P14/News/1234567/Valkomna-till-traningen'],
      [true, 'https://laget.se/exempelif'],
      [true, 'https://www.laget.se/EXEMPELIF_F12/'],
      [false, 'https://www.laget.se/Price.html'],
      [false, 'https://www.laget.se/Search.html'],
      [false, 'https://www.laget.se/'],
      [false, 'https://bloggen.laget.se/exempelif'],
      [false, 'https://www.exempelif.laget.se/exempelif'],
      [false, 'https://example.com/exempelif'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(lagetHandler.match(url, {})).toBe(expected)
    })

    it('should match a team page', () => {
      expect(lagetHandler.match('https://www.laget.se/ExempelIF', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(lagetHandler.match('https://example.com/ExempelIF', {})).toBe(false)
    })

    it('should match a club page on its own domain', () => {
      expect(lagetHandler.match('https://example.com/', { content: classicPage })).toBe(true)
    })

    it('should not match a laget.se subdomain carrying the marker', () => {
      expect(lagetHandler.match('https://api.laget.se/', { content: classicPage })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the news feed for a team page', () => {
      const value = 'https://laget.se/ExempelIF-P14/News/1234567/Valkomna-till-traningen'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.laget.se/ExempelIF-P14/Home/NewsRss',
          hint: { key: 'laget:news', label: 'News' },
        },
      ]

      expect(lagetHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a team as the page writes it', async () => {
      const value = 'https://www.laget.se/ExempelIF+P14'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.laget.se/ExempelIF+P14/Home/NewsRss',
        hint: { key: 'laget:news', label: 'News' },
      }
      const [newsFeed] = await lagetHandler.resolve(value, {})

      expect(newsFeed).toEqual(expected)
    })

    it('should return the news feed at the root of a club on its own domain', () => {
      const value = 'https://www.example.com/News/1234567/Valkomna-till-traningen'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.example.com/Home/NewsRss',
          hint: { key: 'laget:news', label: 'News' },
        },
      ]

      expect(lagetHandler.resolve(value, { content: scriptShellPage })).toEqual(expected)
    })

    it('should keep the http scheme of a club on its own domain', () => {
      const value = 'http://example.com/News/1234567/Valkomna-till-traningen'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://example.com/Home/NewsRss',
          hint: { key: 'laget:news', label: 'News' },
        },
      ]

      expect(lagetHandler.resolve(value, { content: classicPage })).toEqual(expected)
    })

    it('should return empty array for a laget.se subdomain', () => {
      expect(lagetHandler.resolve('https://api.laget.se/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the news hint for a team feed on the apex host over http', () => {
      const value = 'http://laget.se/ExempelIF-P14/Home/NewsRss'
      const expected: DiscoverUriHint = { key: 'laget:news', label: 'News' }

      expect(lagetHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a team feed on the apex host over http as itself', async () => {
      const value = 'http://laget.se/ExempelIF/Home/NewsRss'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'laget:news', label: 'News' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [lagetHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
