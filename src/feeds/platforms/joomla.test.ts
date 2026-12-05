import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { isJoomlaHtml, type JoomlaUrl, joomlaHandler, parseJoomlaUrl } from './joomla.js'

const joomlaHtml = '<meta name="generator" content="Joomla! - Open Source Content Management">'
const otherHtml = '<meta name="generator" content="Drupal 11">'

describe('isJoomlaHtml', () => {
  it('should return true for the Joomla generator meta tag', () => {
    expect(isJoomlaHtml(joomlaHtml)).toBe(true)
  })

  it('should return true for the script options a template keeps', () => {
    const value = `
      <meta name="generator" content="Helix Ultimate - The Most Popular Joomla! Template Framework.">
      <script type="application/json" class="joomla-script-options new">{}</script>
    `

    expect(isJoomlaHtml(value)).toBe(true)
  })

  it('should return false for another generator', () => {
    expect(isJoomlaHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isJoomlaHtml('')).toBe(false)
  })
})

describe('parseJoomlaUrl', () => {
  it('should return the view path for a page', () => {
    const expected: JoomlaUrl = { kind: 'view', path: '/blog/news' }

    expect(parseJoomlaUrl('https://example.com/blog/news')).toEqual(expected)
  })

  it('should return the root path for the home page', () => {
    const expected: JoomlaUrl = { kind: 'view', path: '/' }

    expect(parseJoomlaUrl('https://example.com/')).toEqual(expected)
  })

  it('should return undefined for an unparsable URL', () => {
    expect(parseJoomlaUrl('not-a-url')).toBeUndefined()
  })
})

describe('joomlaHandler', () => {
  describe('match', () => {
    it('should match a Joomla view', () => {
      expect(joomlaHandler.match('https://example.com/announcements', joomlaHtml)).toBe(true)
    })

    it('should not match without content', () => {
      expect(joomlaHandler.match('https://example.com/announcements')).toBe(false)
    })

    it('should not match another platform', () => {
      expect(joomlaHandler.match('https://example.com/', otherHtml)).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(joomlaHandler.resolve('not-a-url')).toEqual([])
    })

    it('should return the RSS and Atom forms of the view', () => {
      const value = 'https://example.com/announcements'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/announcements?format=feed&type=rss',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/announcements?format=feed&type=atom',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })

    it('should write a colon in a routing parameter as is', () => {
      const value = 'https://example.com/index.php?option=com_content&view=category&id=8%3Anews'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/index.php?format=feed&type=rss&option=com_content&view=category&id=8:news',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/index.php?format=feed&type=atom&option=com_content&view=category&id=8:news',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })

    it('should percent-encode a non-ASCII routing value as the page URL writes it', () => {
      const value =
        'https://example.com/index.php?option=com_content&view=category&id=5:%D0%BD%D0%BE%D0%B2%D0%BE%D1%81%D1%82%D0%B8'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/index.php?format=feed&type=rss&option=com_content&view=category&id=5:%D0%BD%D0%BE%D0%B2%D0%BE%D1%81%D1%82%D0%B8',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/index.php?format=feed&type=atom&option=com_content&view=category&id=5:%D0%BD%D0%BE%D0%B2%D0%BE%D1%81%D1%82%D0%B8',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })

    it('should keep a search-engine friendly html suffix', () => {
      const value = 'https://example.com/blogs.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/blogs.html?format=feed&type=rss',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/blogs.html?format=feed&type=atom',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the plus of a page path as the page writes it', async () => {
      const value = 'https://example.com/c+plus.html'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/c+plus.html?format=feed&type=rss',
        hint: { key: 'joomla:view', label: 'View', format: 'rss' },
      }
      const [viewFeed] = await joomlaHandler.resolve(value)

      expect(viewFeed).toEqual(expected)
    })

    it('should build the feeds of the home page on the site root', () => {
      const value = 'https://example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/?format=feed&type=rss',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/?format=feed&type=atom',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })

    it('should drop an existing query string', () => {
      const value = 'https://example.com/announcements/?start=20'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/announcements/?format=feed&type=rss',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/announcements/?format=feed&type=atom',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the query that names the view and drop the rest', () => {
      const value = 'https://example.com/index.php?option=com_content&view=category&id=8&start=20'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/index.php?format=feed&type=rss&option=com_content&view=category&id=8',
          hint: { key: 'joomla:view', label: 'View', format: 'rss' },
        },
        {
          uri: 'https://example.com/index.php?format=feed&type=atom&option=com_content&view=category&id=8',
          hint: { key: 'joomla:view', label: 'View', format: 'atom' },
        },
      ]

      expect(joomlaHandler.resolve(value)).toEqual(expected)
    })
  })
})
