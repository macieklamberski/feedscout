import { describe, expect, it } from 'bun:test'
import {
  type DrupalPage,
  drupalHandler,
  getDrupalPage,
  isDrupalHeaders,
  isDrupalHtml,
} from './drupal.js'

const drupalHtml = '<meta name="Generator" content="Drupal 11 (https://www.drupal.org)" />'
const drupalHeaders = new Headers({ 'x-generator': 'Drupal 11 (https://www.drupal.org)' })
const otherHtml = '<meta name="generator" content="WordPress 6.4">'

describe('isDrupalHtml', () => {
  it('should return true for the Drupal generator meta tag', () => {
    expect(isDrupalHtml(drupalHtml)).toBe(true)
  })

  it('should return false for another generator', () => {
    expect(isDrupalHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isDrupalHtml('')).toBe(false)
  })
})

describe('isDrupalHeaders', () => {
  it('should return true for the x-generator header', () => {
    expect(isDrupalHeaders(drupalHeaders)).toBe(true)
  })

  it('should return false when the header is absent', () => {
    expect(isDrupalHeaders(new Headers())).toBe(false)
    expect(isDrupalHeaders(new Headers({ 'x-generator': 'Hugo 0.120' }))).toBe(false)
  })
})

describe('getDrupalPage', () => {
  it('should return the origin for a base url that is not a path', () => {
    const value = 'https://example.com/site/node/1'
    const content = `
      <script
        type="application/json"
        data-drupal-selector="drupal-settings-json"
      >{"path":{"baseUrl":"https:\\/\\/example.org\\/"}}</script>
    `
    const expected: DrupalPage = { kind: 'site' }

    expect(getDrupalPage(value, content)).toEqual(expected)
  })

  it('should return a base path without a trailing slash', () => {
    const value = 'https://example.com/site/node/1'
    const content = `
      <script
        type="application/json"
        data-drupal-selector="drupal-settings-json"
      >{"path":{"baseUrl":"\\/site"}}</script>
    `
    const expected: DrupalPage = { kind: 'site', base: ['site'] }

    expect(getDrupalPage(value, content)).toEqual(expected)
  })
})

describe('drupalHandler', () => {
  describe('match', () => {
    it('should match a page with the generator meta tag', () => {
      expect(drupalHandler.match('https://example.com/node/1', { content: drupalHtml })).toBe(true)
    })

    it('should match a page with the generator header', () => {
      expect(drupalHandler.match('https://example.com/', { headers: drupalHeaders })).toBe(true)
    })

    it('should not match without content or headers', () => {
      expect(drupalHandler.match('https://example.com/')).toBe(false)
    })

    it('should not match another platform', () => {
      expect(drupalHandler.match('https://example.com/', { content: otherHtml })).toBe(false)
    })

    it('should not match a GCS-web page carrying the generator meta tag', () => {
      const value = `${drupalHtml}<link rel="stylesheet" href="/sites/g/files/knoqqb12345/files/css/css_abc.css">`

      expect(drupalHandler.match('https://investors.example.com/', { content: value })).toBe(false)
    })
  })

  describe('match under a <base href>', () => {
    it('should match when the base moves the site files off the site', () => {
      const value = `
        ${drupalHtml}
        <base href="https://cdn.example.net/">
        <link rel="stylesheet" href="/sites/g/files/knoqqb12345/files/css/css_abc.css">
      `

      expect(drupalHandler.match('https://example.com/', { content: value })).toBe(true)
    })
  })

  describe('resolve', () => {
    it('should return the site feed', () => {
      const value = 'https://example.com/node/1'
      const expected = [
        { uri: 'https://example.com/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value)).toEqual(expected)
    })

    it('should add the topic feed for a topic page', () => {
      const value = 'https://example.com/taxonomy/term/3'
      const expected = [
        {
          uri: 'https://example.com/taxonomy/term/3/feed',
          hint: { key: 'drupal:topic', label: 'Topic' },
        },
        { uri: 'https://example.com/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the language folder in the topic feed alone', () => {
      const value = 'https://example.com/en/taxonomy/term/17'
      const content = `
        <script
          type="application/json"
          data-drupal-selector="drupal-settings-json"
        >{"path":{"baseUrl":"\\/","pathPrefix":"en\\/","currentPath":"taxonomy\\/term\\/17"}}</script>
      `
      const expected = [
        {
          uri: 'https://example.com/en/taxonomy/term/17/feed',
          hint: { key: 'drupal:topic', label: 'Topic' },
        },
        { uri: 'https://example.com/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should build the site feed beside the topic when the page prints no settings', () => {
      const value = 'https://example.com/site/taxonomy/term/3'
      const expected = [
        {
          uri: 'https://example.com/site/taxonomy/term/3/feed',
          hint: { key: 'drupal:topic', label: 'Topic' },
        },
        { uri: 'https://example.com/site/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value)).toEqual(expected)
    })

    it('should add the blog feed for the blog of one user', () => {
      const value = 'https://example.com/blog/1'
      const expected = [
        { uri: 'https://example.com/blog/1/feed', hint: { key: 'drupal:blog', label: 'Blog' } },
        { uri: 'https://example.com/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value)).toEqual(expected)
    })

    it('should build the site feed from the base path of an install under a sub-path', () => {
      const value = 'https://example.com/site/node/1'
      const content = `
        <script
          type="application/json"
          data-drupal-selector="drupal-settings-json"
        >{"path":{"baseUrl":"\\/site\\/","pathPrefix":"","currentPath":"node\\/1"}}</script>
      `
      const expected = [
        { uri: 'https://example.com/site/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should fall back to the origin for malformed settings', () => {
      const value = 'https://example.com/site/node/1'
      const content = `
        <script
          type="application/json"
          data-drupal-selector="drupal-settings-json"
        >{"path":</script>
      `
      const expected = [
        { uri: 'https://example.com/rss.xml', hint: { key: 'drupal:site', label: 'Site' } },
      ]

      expect(drupalHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return empty array for a url that does not parse', () => {
      const value = 'not a url'

      expect(drupalHandler.resolve(value)).toHaveLength(0)
    })
  })
})
