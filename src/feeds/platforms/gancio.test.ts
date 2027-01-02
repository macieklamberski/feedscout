import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { DiscoverUriEntry, ResolveUrlFn } from '../../common/types.js'
import { createReadLink } from '../../common/utils/links.js'
import { gancioHandler } from './gancio.js'

const eventsScript = '<script src="/gancio-events.es.js"></script>'
const content = `
  <link
    rel="stylesheet"
    href="https://example.org/custom_css"
  >
  ${eventsScript}
`

describe('gancioHandler', () => {
  describe('match', () => {
    it('should match a page carrying the custom_css stylesheet', () => {
      expect(gancioHandler.match('https://example.org/', { content })).toBe(true)
    })

    it('should match the custom_css stylesheet among other rel words', () => {
      const value = `<link rel="alternate stylesheet" href="/custom_css">${eventsScript}`

      expect(gancioHandler.match('https://example.org/', { content: value })).toBe(true)
    })

    it('should not match the stylesheet without the events script', () => {
      const value = '<link rel="stylesheet" href="/custom_css">'

      expect(gancioHandler.match('https://example.org/', { content: value })).toBe(false)
    })

    it('should not match a page without the stylesheet', () => {
      const value = '<link rel="stylesheet" href="/_nuxt/css/238c047.css">'

      expect(gancioHandler.match('https://example.org/', { content: value })).toBe(false)
    })

    it('should not match a custom_css link that is not a stylesheet', () => {
      const value = '<link rel="preload" href="/custom_css">'

      expect(gancioHandler.match('https://example.org/', { content: value })).toBe(false)
    })

    it('should not match a stylesheet whose root does not hold the page', () => {
      const value = `<link rel="stylesheet" href="/assets/custom_css">${eventsScript}`

      expect(gancioHandler.match('https://example.org/', { content: value })).toBe(false)
    })

    it('should not match a stylesheet on another host', () => {
      const value = `<link rel="stylesheet" href="https://example.com/custom_css">${eventsScript}`

      expect(gancioHandler.match('https://example.org/', { content: value })).toBe(false)
    })

    it('should not match without content', () => {
      expect(gancioHandler.match('https://example.org/')).toBe(false)
    })

    it('should match when a url hook moves the page links to https', () => {
      const value = `<link rel="stylesheet" href="/custom_css">${eventsScript}`
      const resolveUrlFn: ResolveUrlFn = (url, base) => {
        return resolveUrl(url, base)?.replace('http:', 'https:')
      }

      expect(gancioHandler.match('http://example.org/', { content: value, resolveUrlFn })).toBe(
        true,
      )
    })

    it('should match when matchUrlFn moves the page off the host it was fetched from', () => {
      const value = `<link rel="stylesheet" href="/custom_css">${eventsScript}`
      const readLink = createReadLink('https://proxy.example.com/events.example.org/', undefined)

      expect(gancioHandler.match('https://events.example.org/', { content: value, readLink })).toBe(
        true,
      )
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a tag as the page writes it', async () => {
      const value = 'https://example.org/tag/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.org/feed/rss/tag/c+plus',
        hint: { key: 'gancio:tag', label: 'Tag' },
      }
      const [tagFeed] = await gancioHandler.resolve(value, { content })

      expect(tagFeed).toEqual(expected)
    })

    it('should return the site feed for the home page', () => {
      const expected = [
        {
          uri: 'https://example.org/feed/rss',
          hint: { key: 'gancio:site', label: 'Site' },
        },
      ]

      expect(gancioHandler.resolve('https://example.org/', { content })).toEqual(expected)
    })

    it('should return the tag feed for a tag page', () => {
      const value = 'https://example.org/tag/book%20fair'
      const expected = [
        {
          uri: 'https://example.org/feed/rss/tag/book%20fair',
          hint: { key: 'gancio:tag', label: 'Tag' },
        },
      ]

      expect(gancioHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the place feed by id for a place page', () => {
      const value = 'https://example.org/place/27/Town%20Hall'
      const expected = [
        {
          uri: 'https://example.org/feed/rss/place/27',
          hint: { key: 'gancio:place', label: 'Place' },
        },
      ]

      expect(gancioHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the collection feed for a collection page', () => {
      const value = 'https://example.org/collection/Music'
      const expected = [
        {
          uri: 'https://example.org/feed/rss/collection/Music',
          hint: { key: 'gancio:collection', label: 'Collection' },
        },
      ]

      expect(gancioHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should build the feeds from the install root the stylesheet names', () => {
      const value = 'https://example.org/events/tag/music'
      const subPathContent = `<link rel="stylesheet" href="https://example.org/events/custom_css">${eventsScript}`
      const expected = [
        {
          uri: 'https://example.org/events/feed/rss/tag/music',
          hint: { key: 'gancio:tag', label: 'Tag' },
        },
      ]

      expect(gancioHandler.resolve(value, { content: subPathContent })).toEqual(expected)
    })

    it('should return nothing without the stylesheet', () => {
      expect(gancioHandler.resolve('https://example.org/', { content: '' })).toHaveLength(0)
    })
  })
})
