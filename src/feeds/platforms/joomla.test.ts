import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { createReadLink } from '../../common/utils/links.js'
import { isJoomlaHtml, joomlaHandler } from './joomla.js'

const joomlaHtml = '<meta name="generator" content="Joomla! - Open Source Content Management">'
const coreScriptValues = [
  '<script src="/includes/js/joomla.javascript.js"></script>',
  '<script src="/includes/js/joomla.javascript.js?v=2"></script>',
  '<script src="/includes/js/joomla.javascript.js.pagespeed.jm.aB3.js"></script>',
  '<script src="https://www.example.com/news/includes/js/joomla.javascript.js"></script>',
]

const otherScriptValues = [
  '<a href="/includes/js/joomla.javascript.js">joomla.javascript.js</a>',
  '<script>const path = "/includes/js/joomla.javascript.js"</script>',
  '<script src="/cms/includes/js/joomla.javascript.js"></script>', // vBulletin beside a Joomla
  '<script src="https://example.org/includes/js/joomla.javascript.js"></script>',
  '<script src="/combine.php?file=/includes/js/joomla.javascript.js"></script>',
  '<script src="/includes/js/mambojavascript.js"></script>', // Mambo
  '<script src="/files/media/system/js/core.js"></script>', // Drupal site moved off Joomla
  '<script src="/files/media/jui/js/jquery.min.js"></script>', // WordPress site moved off Joomla
]

const otherHtml = '<meta name="generator" content="Drupal 11">'

describe('isJoomlaHtml', () => {
  const readLink = createReadLink('https://example.com/news/42', undefined)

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

  it.each(coreScriptValues)('should return true for a core script, %s', (value) => {
    expect(isJoomlaHtml(value, readLink)).toBe(true)
  })

  it.each(otherScriptValues)('should return false for %s', (value) => {
    expect(isJoomlaHtml(value, readLink)).toBe(false)
  })

  it('should return false for another generator', () => {
    expect(isJoomlaHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isJoomlaHtml('')).toBe(false)
  })
})

describe('joomlaHandler', () => {
  describe('match', () => {
    it('should match a Joomla view', () => {
      const isMatch = joomlaHandler.match('https://example.com/announcements', {
        content: joomlaHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should match a rebranded Joomla by its core script', () => {
      const isMatch = joomlaHandler.match(
        'https://example.com/index.php?option=com_content&view=category&id=23',
        {
          content: `
            <meta name="generator" content="MemberClicks Content Management System">
            <script src="/includes/js/joomla.javascript.js"></script>
          `,
        },
      )

      expect(isMatch).toBe(true)
    })

    it('should not match without content', () => {
      expect(joomlaHandler.match('https://example.com/announcements')).toBe(false)
    })

    it('should not match another platform', () => {
      expect(joomlaHandler.match('https://example.com/', { content: otherHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(joomlaHandler.resolve('not-a-url')).toHaveLength(0)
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

    it('should keep the plus of a page path as the page writes it', async () => {
      const value = 'https://example.com/c+plus.html'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/c+plus.html?format=feed&type=rss',
        hint: { key: 'joomla:view', label: 'View', format: 'rss' },
      }
      const [viewFeed] = await joomlaHandler.resolve(value)

      expect(viewFeed).toEqual(expected)
    })
  })
})
