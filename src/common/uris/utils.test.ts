import { describe, expect, it } from 'bun:test'
import { isOfAllowedMimeType, matchesAnyOfLinkSelectors, normalizeMimeType } from './utils.js'

describe('normalizeMimeType', () => {
  it('should extract base MIME type without parameters', () => {
    const value = 'application/rss+xml; charset=utf-8'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type without parameters', () => {
    const value = 'application/atom+xml'
    const expected = 'application/atom+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should normalize case to lowercase', () => {
    const value = 'APPLICATION/RSS+XML'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should trim whitespace', () => {
    const value = '  application/rss+xml  '
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle multiple parameters', () => {
    const value = 'application/rss+xml; charset=utf-8; boundary=something'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle empty string', () => {
    const value = ''
    const expected = ''

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle string with only semicolons', () => {
    const value = ';;;'
    const expected = ''

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type with space before semicolon', () => {
    const value = 'application/rss+xml ; charset=utf-8'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type with tab characters', () => {
    const value = 'application/rss+xml\t; charset=utf-8'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type with newline characters', () => {
    const value = 'application/rss+xml\n; charset=utf-8'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type starting with semicolon', () => {
    const value = '; charset=utf-8'
    const expected = ''

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type with quotes in parameters', () => {
    const value = 'application/rss+xml; charset="utf-8"'
    const expected = 'application/rss+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })

  it('should handle MIME type with mixed whitespace', () => {
    const value = ' \t application/atom+xml \n '
    const expected = 'application/atom+xml'

    expect(normalizeMimeType(value)).toBe(expected)
  })
})

describe('matchesAnyOfLinkSelectors', () => {
  it('should return true when rel matches selector without types', () => {
    const rel = 'feed'
    const type = undefined
    const selectors = [{ rel: 'feed' }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should return true when rel and type match selector', () => {
    const rel = 'alternate'
    const type = 'application/rss+xml'
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml', 'application/atom+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should return false when rel matches but type does not', () => {
    const rel = 'alternate'
    const type = 'text/html'
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(false)
  })

  it('should return false when rel does not match', () => {
    const rel = 'stylesheet'
    const type = 'application/rss+xml'
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(false)
  })

  it('should return true when type is undefined and selector has no types', () => {
    const rel = 'feed'
    const type = undefined
    const selectors = [{ rel: 'feed' }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should return false when type is undefined but selector requires types', () => {
    const rel = 'alternate'
    const type = undefined
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(false)
  })

  it('should match rel case-insensitively', () => {
    const rel = 'ALTERNATE'
    const type = 'application/rss+xml'
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should match type case-insensitively', () => {
    const rel = 'alternate'
    const type = 'APPLICATION/RSS+XML'
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should match any selector in array', () => {
    const rel = 'feed'
    const type = undefined
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }, { rel: 'feed' }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should return false for empty selectors array', () => {
    const rel = 'alternate'
    const type = 'application/rss+xml'
    const selectors: Array<{ rel: string; types?: Array<string> }> = []

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(false)
  })

  it('should match rel as word in space-separated value', () => {
    const rel = 'alternate feed'
    const type = undefined
    const selectors = [{ rel: 'feed' }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should not match partial rel word', () => {
    const rel = 'feedburner'
    const type = undefined
    const selectors = [{ rel: 'feed' }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(false)
  })

  it('should handle type with charset parameter', () => {
    const rel = 'alternate'
    const type = 'application/rss+xml; charset=utf-8'
    const selectors = [{ rel: 'alternate', types: ['application/rss+xml'] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })

  it('should handle empty types array as allowing any type', () => {
    const rel = 'alternate'
    const type = 'text/html'
    const selectors = [{ rel: 'alternate', types: [] }]

    expect(matchesAnyOfLinkSelectors(rel, type, selectors)).toBe(true)
  })
})

describe('isOfAllowedMimeType', () => {
  it('should return true when type matches allowed type', () => {
    const type = 'application/rss+xml'
    const allowedTypes = ['application/rss+xml', 'application/atom+xml']

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(true)
  })

  it('should return true when allowedTypes is empty', () => {
    const type = 'text/html'
    const allowedTypes: Array<string> = []

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(true)
  })

  it('should return false when type is undefined', () => {
    const type = undefined
    const allowedTypes = ['application/rss+xml']

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(false)
  })

  it('should return true when type is undefined and allowedTypes is empty', () => {
    const type = undefined
    const allowedTypes: Array<string> = []

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(true)
  })

  it('should return false when type does not match allowed types', () => {
    const type = 'text/html'
    const allowedTypes = ['application/rss+xml', 'application/atom+xml']

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(false)
  })

  it('should match case-insensitively', () => {
    const type = 'APPLICATION/RSS+XML'
    const allowedTypes = ['application/rss+xml']

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(true)
  })

  it('should handle type with charset parameter', () => {
    const type = 'application/rss+xml; charset=utf-8'
    const allowedTypes = ['application/rss+xml']

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(true)
  })

  it('should handle type with whitespace around charset', () => {
    const type = 'application/rss+xml ; charset=utf-8'
    const allowedTypes = ['application/rss+xml']

    expect(isOfAllowedMimeType(type, allowedTypes)).toBe(true)
  })
})
