import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { getOmekaPage, isOmekaHtml, type OmekaPage, omekaHandler } from './omeka.js'

const pageUrl = 'https://example.com/'
const omekaHtml = `
  <head>
    <link
      href="/plugins/GoogleAnalytics/views/public/css/googleanalytics.css?v=3.2.1"
      media="all"
      rel="stylesheet"
      type="text/css"
    >
  </head>
`
const omekaSubPathHtml = `
  <head>
    <link
      href="/biblioteca/plugins/ConnectedCarousel/views/public/css/slick.css?v=2.7.1"
      media="all"
      rel="stylesheet"
      type="text/css"
    >
  </head>
`
const omekaAbsoluteHtml = `
  <head>
    <link
      href="https://example.com/plugins/Html5Media/views/shared/mediaelement/mediaelementplayer.css"
      media="all"
      rel="stylesheet"
      type="text/css"
    >
  </head>
`
const omekaCoreHtml = `
  <head>
    <link
      href="/application/views/scripts/css/public.css?v=3.1.2"
      media="all"
      rel="stylesheet"
      type="text/css"
    >
  </head>
`
const wordpressPluginHtml = `
  <script src="https://shop.example/wp-content/plugins/campaign-monitor-for-woocommerce/views/public/js/app.js?ver=1.5"></script>
`
const otherHtml = `
  <head>
    <link
      href="/wp-content/plugins/jetpack/css/jetpack.css"
      rel="stylesheet"
    >
  </head>
`

describe('isOmekaHtml', () => {
  it('should return true for a plugin public view asset', () => {
    expect(isOmekaHtml(omekaHtml, pageUrl)).toBe(true)
  })

  it('should return true for a plugin shared view asset', () => {
    expect(isOmekaHtml(omekaAbsoluteHtml, pageUrl)).toBe(true)
  })

  it('should return true for a core script asset', () => {
    expect(isOmekaHtml(omekaCoreHtml, pageUrl)).toBe(true)
  })

  it('should return true for the core globals script', () => {
    const value = `
      <script src="/application/views/scripts/javascripts/globals.js?v=3.1.2"></script>
    `

    expect(isOmekaHtml(value, pageUrl)).toBe(true)
  })

  it('should return false for another file under the core views path', () => {
    const value = '<link href="/application/views/scripts/css/layout.css" rel="stylesheet">'

    expect(isOmekaHtml(value, pageUrl)).toBe(false)
  })

  it('should return false for a plugin view path outside an asset element', () => {
    const value = '<p>Copy it to "/plugins/MyPlugin/views/public/css/style.css".</p>'

    expect(isOmekaHtml(value, pageUrl)).toBe(false)
  })

  it('should return false for a WordPress plugin view asset', () => {
    expect(isOmekaHtml(wordpressPluginHtml, pageUrl)).toBe(false)
  })

  it('should return false for other software', () => {
    expect(isOmekaHtml(otherHtml, pageUrl)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isOmekaHtml('', pageUrl)).toBe(false)
  })
})

describe('getOmekaPage', () => {
  it('should return the root of a site at the origin', () => {
    const expected: OmekaPage = { kind: 'page', base: [] }

    expect(getOmekaPage('https://example.com/', omekaHtml)).toEqual(expected)
  })

  it('should return the root of a site under a sub-path', () => {
    const expected: OmekaPage = { kind: 'page', base: ['biblioteca'] }

    expect(getOmekaPage('https://example.com/biblioteca/', omekaSubPathHtml)).toEqual(expected)
  })

  it('should return the root named by an absolute asset URL', () => {
    const expected: OmekaPage = { kind: 'page', base: [] }

    expect(getOmekaPage('https://example.com/exhibits', omekaAbsoluteHtml)).toEqual(expected)
  })

  it('should return undefined for a url that does not parse', () => {
    expect(getOmekaPage('not a url', omekaHtml)).toBeUndefined()
  })

  it('should return undefined for an asset on another host', () => {
    const value = '<link href="https://cdn.example.net/omeka/plugins/X/views/public/a.css">'

    expect(getOmekaPage('https://example.com/omeka/items', value)).toBeUndefined()
  })

  it('should return undefined for a page outside the root the asset names', () => {
    expect(getOmekaPage('https://example.com/blog/post', omekaSubPathHtml)).toBeUndefined()
  })

  it('should return undefined without an asset', () => {
    expect(getOmekaPage('https://example.com/', otherHtml)).toBeUndefined()
  })

  it('should return the root named by a core script asset', () => {
    const expected: OmekaPage = { kind: 'item', base: [], id: '1000' }

    expect(getOmekaPage('https://example.com/items/show/1000', omekaCoreHtml)).toEqual(expected)
  })

  it('should return the id of an item shown inside an exhibit', () => {
    const value = 'https://example.com/biblioteca/exhibits/show/poesia/item/1000'
    const expected: OmekaPage = {
      kind: 'item',
      base: ['biblioteca'],
      id: '1000',
    }

    expect(getOmekaPage(value, omekaSubPathHtml)).toEqual(expected)
  })

  it('should return a page for an exhibit page', () => {
    const value = 'https://example.com/biblioteca/exhibits/show/poesia/item'
    const expected: OmekaPage = { kind: 'page', base: ['biblioteca'] }

    expect(getOmekaPage(value, omekaSubPathHtml)).toEqual(expected)
  })

  it('should return the query of a tag browse page', () => {
    const value = 'https://example.com/biblioteca/items/browse?tags=poes%C3%ADa'
    const expected: OmekaPage = {
      kind: 'browse',
      base: ['biblioteca'],
      query: { tags: 'poesía' },
    }

    expect(getOmekaPage(value, omekaSubPathHtml)).toEqual(expected)
  })

  it('should return the tag of a tag route page', () => {
    const value = 'https://example.com/biblioteca/items/browse/tag/Hyde+Park%20Maps'
    const expected: OmekaPage = {
      kind: 'tag',
      base: ['biblioteca'],
      tag: 'Hyde+Park Maps',
    }

    expect(getOmekaPage(value, omekaSubPathHtml)).toEqual(expected)
  })

  it('should return the query of a collection browse page', () => {
    const expected: OmekaPage = {
      kind: 'browse',
      base: [],
      query: { collection: '2' },
    }

    expect(getOmekaPage('https://example.com/items/browse?collection=2', omekaHtml)).toEqual(
      expected,
    )
  })

  it('should drop the page and the search button from the query', () => {
    const value =
      'https://example.com/items/browse?advanced%5B0%5D%5Belement_id%5D=50&advanced%5B0%5D%5Btype%5D=contains&advanced%5B0%5D%5Bterms%5D=letter&submit_search=Search&page=2'
    const expected: OmekaPage = {
      kind: 'browse',
      base: [],
      query: {
        'advanced[0][element_id]': '50',
        'advanced[0][type]': 'contains',
        'advanced[0][terms]': 'letter',
      },
    }

    expect(getOmekaPage(value, omekaHtml)).toEqual(expected)
  })

  it('should keep the sort of a browse page', () => {
    const value =
      'https://example.com/items/browse?tags=Blacksburg&sort_field=Dublin+Core%2CTitle&page=2'
    const expected: OmekaPage = {
      kind: 'browse',
      base: [],
      query: { tags: 'Blacksburg', sort_field: 'Dublin Core,Title' },
    }

    expect(getOmekaPage(value, omekaHtml)).toEqual(expected)
  })

  it('should drop the page and the search button in uppercase from the query', () => {
    const value = 'https://example.com/items/browse?tags=Blacksburg&Submit_Search=Search&PAGE=2'
    const expected: OmekaPage = {
      kind: 'browse',
      base: [],
      query: { tags: 'Blacksburg' },
    }

    expect(getOmekaPage(value, omekaHtml)).toEqual(expected)
  })

  it('should return the query of the short items route', () => {
    const expected: OmekaPage = {
      kind: 'browse',
      base: [],
      query: { tags: '1931' },
    }

    expect(getOmekaPage('https://example.com/items?tags=1931', omekaHtml)).toEqual(expected)
  })

  it('should return a page for a browse page with no filter', () => {
    const expected: OmekaPage = { kind: 'page', base: [] }

    expect(getOmekaPage('https://example.com/items/browse?page=3', omekaHtml)).toEqual(expected)
  })

  it('should return a page for a filtered page outside the items browse', () => {
    const expected: OmekaPage = { kind: 'page', base: [] }

    expect(getOmekaPage('https://example.com/collections/browse?tags=1931', omekaHtml)).toEqual(
      expected,
    )
  })
})

describe('omekaHandler', () => {
  describe('match', () => {
    it('should match an Omeka page', () => {
      expect(omekaHandler.match('https://example.com/', { content: omekaHtml })).toBe(true)
    })

    it('should not match without content', () => {
      expect(omekaHandler.match('https://example.com/', {})).toBe(false)
    })

    it('should not match a plugin asset on another host', () => {
      const value = '<link href="https://cdn.example.net/plugins/X/views/public/a.css">'

      expect(omekaHandler.match('https://example.com/', { content: value })).toBe(false)
    })

    it('should not match a page outside the root the asset names', () => {
      const isMatch = omekaHandler.match('https://example.com/blog/post', {
        content: omekaSubPathHtml,
      })

      expect(isMatch).toBe(false)
    })

    it('should not match a WordPress plugin view asset', () => {
      expect(omekaHandler.match('https://shop.example/', { content: wordpressPluginHtml })).toBe(
        false,
      )
    })

    it('should not match other software', () => {
      expect(omekaHandler.match('https://example.com/', { content: otherHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the filtered items feeds for a browse page', () => {
      const value = 'https://example.com/biblioteca/items/browse?tags=poes%C3%ADa'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/biblioteca/items/browse?tags=poes%C3%ADa&output=rss2',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'rss' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse?tags=poes%C3%ADa&output=atom',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaSubPathHtml })).toEqual(expected)
    })

    it('should form-encode the query of a browse page in its own order', () => {
      const value = 'https://example.com/items/browse?tags=art,design&search=old%20maps&page=2'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/items/browse?tags=art%2Cdesign&search=old+maps&output=rss2',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'rss' },
        },
        {
          uri: 'https://example.com/items/browse?tags=art%2Cdesign&search=old+maps&output=atom',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaHtml })).toEqual(expected)
    })

    it('should return the items feeds for a browse page with only a sort', () => {
      const value = 'https://example.com/items/browse?sort_field=added&sort_dir=d'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/items/browse?sort_field=added&sort_dir=d&output=rss2',
          hint: { key: 'omeka:items', label: 'Items', format: 'rss' },
        },
        {
          uri: 'https://example.com/items/browse?sort_field=added&sort_dir=d&output=atom',
          hint: { key: 'omeka:items', label: 'Items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaHtml })).toEqual(expected)
    })

    it('should return the tag feeds and the items feeds for a tag route page', () => {
      const value = 'https://example.com/biblioteca/items/browse/tag/Hyde+Park'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/biblioteca/items/browse/tag/Hyde+Park?output=rss2',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'rss' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse/tag/Hyde+Park?output=atom',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'atom' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse?output=rss2',
          hint: { key: 'omeka:items', label: 'Items', format: 'rss' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse?output=atom',
          hint: { key: 'omeka:items', label: 'Items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaSubPathHtml })).toEqual(expected)
    })

    it('should keep the %2B of a tag as the page writes it', async () => {
      const value = 'https://example.com/biblioteca/items/browse/tag/C%2B%2B'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/biblioteca/items/browse/tag/C%2B%2B?output=rss2',
        hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'rss' },
      }
      const [tagFeed] = await omekaHandler.resolve(value, { content: omekaSubPathHtml })

      expect(tagFeed).toEqual(expected)
    })

    it('should return the items feeds for any other page', () => {
      const value = 'https://example.com/biblioteca/exhibits/show/poesia'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/biblioteca/items/browse?output=rss2',
          hint: { key: 'omeka:items', label: 'Items', format: 'rss' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse?output=atom',
          hint: { key: 'omeka:items', label: 'Items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaSubPathHtml })).toEqual(expected)
    })

    it('should return the item feed and the items feeds for an item page', () => {
      const value = 'https://example.com/biblioteca/items/show/1000'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/biblioteca/items/show/1000?output=atom',
          hint: { key: 'omeka:item', label: 'Item', format: 'atom' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse?output=rss2',
          hint: { key: 'omeka:items', label: 'Items', format: 'rss' },
        },
        {
          uri: 'https://example.com/biblioteca/items/browse?output=atom',
          hint: { key: 'omeka:items', label: 'Items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaSubPathHtml })).toEqual(expected)
    })

    it('should return the item feed under its own page for an item inside an exhibit', () => {
      const value = 'https://alice.omeka.net/exhibits/show/maps/item/1000'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.omeka.net/items/show/1000?output=atom',
          hint: { key: 'omeka:item', label: 'Item', format: 'atom' },
        },
        {
          uri: 'https://alice.omeka.net/items/browse?output=rss2',
          hint: { key: 'omeka:items', label: 'Items', format: 'rss' },
        },
        {
          uri: 'https://alice.omeka.net/items/browse?output=atom',
          hint: { key: 'omeka:items', label: 'Items', format: 'atom' },
        },
      ]

      expect(omekaHandler.resolve(value, { content: omekaHtml })).toEqual(expected)
    })

    it('should return no feeds for a page outside the root the asset names', () => {
      const value = 'https://example.com/blog/post'

      expect(omekaHandler.resolve(value, { content: omekaSubPathHtml })).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the item hint for an item feed inside an exhibit', () => {
      const value = 'https://alice.omeka.net/exhibits/show/maps/item/123?output=atom'
      const expected: DiscoverUriHint = { key: 'omeka:item', label: 'Item', format: 'atom' }

      expect(omekaHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the items hint for a feed with only a page number', () => {
      const value = 'https://alice.omeka.net/items/browse?output=atom&page=2'
      const expected: DiscoverUriHint = { key: 'omeka:items', label: 'Items', format: 'atom' }

      expect(omekaHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the filtered items hint for an RSS feed with a tag', () => {
      const value = 'https://alice.omeka.net/items/browse?output=rss2&tags=maps'
      const expected: DiscoverUriHint = {
        key: 'omeka:filtered-items',
        label: 'Filtered items',
        format: 'rss',
      }

      expect(omekaHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the items hint for a sorted Atom feed on the short route', () => {
      const value = 'https://alice.omeka.net/items?output=atom&sort_dir=a&sort_field=added'
      const expected: DiscoverUriHint = { key: 'omeka:items', label: 'Items', format: 'atom' }

      expect(omekaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a searched page of the items feed as itself', async () => {
      const value =
        'https://alice.omeka.net/items/browse/1?output=rss2&search=maps&submit_search=Search'
      const options = {
        ...defaultPlatformOptions,
        handlers: [omekaHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.omeka.net/items/browse/1?output=rss2&search=maps&submit_search=Search',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'rss' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
