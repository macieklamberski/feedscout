import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { MatchUrlFn, UriEntry } from '../../types.js'
import {
  extractSectionBaseUrls,
  generatePathUrlCombinations,
  generateUrlCombinations,
  getAncestorPathBases,
  getSubdomainVariants,
  getWwwCounterpart,
} from './utils.js'

describe('generateUrlCombinations', () => {
  it('should generate all URL combinations from multiple bases and URIs', () => {
    const baseUrls = ['https://example.com', 'https://blog.example.com']
    const feedUris = ['/feed.xml', '/rss.xml']
    const expected = [
      'https://example.com/feed.xml',
      'https://example.com/rss.xml',
      'https://blog.example.com/feed.xml',
      'https://blog.example.com/rss.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should generate combinations with single base and multiple URIs', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['/feed.xml', '/rss.xml', '/atom.xml']
    const expected = [
      'https://example.com/feed.xml',
      'https://example.com/rss.xml',
      'https://example.com/atom.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should generate combinations with multiple bases and single URI', () => {
    const baseUrls = ['https://example.com', 'https://www.example.com', 'https://blog.example.com']
    const feedUris = ['/feed.xml']
    const expected = [
      'https://example.com/feed.xml',
      'https://www.example.com/feed.xml',
      'https://blog.example.com/feed.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle relative URIs without leading slash', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['feed.xml', 'rss.xml']
    const expected = ['https://example.com/feed.xml', 'https://example.com/rss.xml']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle base URLs with trailing slash', () => {
    const baseUrls = ['https://example.com/']
    const feedUris = ['/feed.xml', 'rss.xml']
    const expected = ['https://example.com/feed.xml', 'https://example.com/rss.xml']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle base URLs with paths', () => {
    const baseUrls = ['https://example.com/blog/']
    const feedUris = ['/feed.xml', 'rss.xml']
    const expected = ['https://example.com/feed.xml', 'https://example.com/blog/rss.xml']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle query parameters in URIs with leading slash', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['/?feed=rss', '/?feed=atom']
    const expected = ['https://example.com/?feed=rss', 'https://example.com/?feed=atom']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle bare query string URIs against root base', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['?format=rss', '?rss=1']
    const expected = ['https://example.com/?format=rss', 'https://example.com/?rss=1']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle bare query string URIs against base with path', () => {
    const baseUrls = ['https://example.com/blog']
    const feedUris = ['?format=rss', '?atom=1']
    const expected = ['https://example.com/blog?format=rss', 'https://example.com/blog?atom=1']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle bare query string URIs against base with trailing slash', () => {
    const baseUrls = ['https://example.com/blog/']
    const feedUris = ['?format=rss']
    const expected = ['https://example.com/blog/?format=rss']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle bare query string URIs against base with port', () => {
    const baseUrls = ['https://example.com:8080/blog']
    const feedUris = ['?feed=rss']
    const expected = ['https://example.com:8080/blog?feed=rss']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle mixed path, query, and absolute URIs', () => {
    const baseUrls = ['https://example.com/blog']
    const feedUris = ['/feed.xml', '?format=rss', 'https://feeds.example.com/rss.xml']
    const expected: Array<UriEntry> = [
      'https://example.com/feed.xml',
      'https://example.com/blog?format=rss',
      'https://feeds.example.com/rss.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle array entries with bare query strings', () => {
    const baseUrls = ['https://example.com']
    const feedUris = [['/feed/atom/', '?feed=atom']]
    const expected: Array<UriEntry> = [
      ['https://example.com/feed/atom/', 'https://example.com/?feed=atom'],
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle absolute URIs', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['https://feeds.example.com/rss.xml']
    const expected: Array<UriEntry> = ['https://feeds.example.com/rss.xml']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle mixed relative and absolute URIs', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['/feed.xml', 'https://feeds.example.com/rss.xml']
    const expected: Array<UriEntry> = [
      'https://example.com/feed.xml',
      'https://feeds.example.com/rss.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should return empty array when baseUrls is empty', () => {
    const baseUrls: Array<string> = []
    const feedUris = ['/feed.xml', '/rss.xml']
    const expected: Array<string> = []

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should return empty URIs array', () => {
    const baseUrls = ['https://example.com']
    const feedUris: Array<string> = []
    const expected: Array<string> = []

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should return empty array when both arrays are empty', () => {
    const baseUrls: Array<string> = []
    const feedUris: Array<string> = []
    const expected: Array<string> = []

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle single base and single URI', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['/feed.xml']
    const expected: Array<UriEntry> = ['https://example.com/feed.xml']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should preserve URL encoding in URIs', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['/feed%20name.xml', '/rss%2Batom.xml']
    const expected: Array<UriEntry> = [
      'https://example.com/feed%20name.xml',
      'https://example.com/rss%2Batom.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle different protocols in base URLs', () => {
    const baseUrls = ['http://example.com', 'https://example.com']
    const feedUris = ['/feed.xml']
    const expected: Array<UriEntry> = [
      'http://example.com/feed.xml',
      'https://example.com/feed.xml',
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle ports in base URLs', () => {
    const baseUrls = ['https://example.com:8080']
    const feedUris = ['/feed.xml']
    const expected: Array<UriEntry> = ['https://example.com:8080/feed.xml']

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should resolve array entries as alternative groups', () => {
    const baseUrls = ['https://example.com']
    const feedUris = [['/feed/', '?feed=rss']]
    const expected: Array<UriEntry> = [
      ['https://example.com/feed/', 'https://example.com/?feed=rss'],
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should handle mixed string and array entries', () => {
    const baseUrls = ['https://example.com']
    const feedUris = ['/rss.xml', ['/feed/', '?feed=rss']]
    const expected: Array<UriEntry> = [
      'https://example.com/rss.xml',
      ['https://example.com/feed/', 'https://example.com/?feed=rss'],
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should resolve empty array entry as empty alternatives group', () => {
    const baseUrls = ['https://example.com']
    const feedUris: Array<Array<string>> = [[]]
    const expected: Array<UriEntry> = [[]]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should resolve array entries across multiple base URLs', () => {
    const baseUrls = ['https://example.com', 'https://blog.example.com']
    const feedUris = [['/feed/', '?feed=rss']]
    const expected: Array<UriEntry> = [
      ['https://example.com/feed/', 'https://example.com/?feed=rss'],
      ['https://blog.example.com/feed/', 'https://blog.example.com/?feed=rss'],
    ]

    expect(generateUrlCombinations(baseUrls, feedUris)).toEqual(expected)
  })

  it('should skip a base that does not parse', () => {
    const baseUrls = ['not-a-url', 'https://example.com']
    const expected: Array<UriEntry> = ['https://example.com/feed.xml']

    expect(generateUrlCombinations(baseUrls, ['/feed.xml'])).toEqual(expected)
  })

  it('should skip a URI that does not resolve', () => {
    const feedUris = ['https://exa mple.com/feed.xml', '/rss.xml']
    const expected: Array<UriEntry> = ['https://example.com/rss.xml']

    expect(generateUrlCombinations(['https://example.com'], feedUris)).toEqual(expected)
  })

  it('should skip an alternative that does not resolve', () => {
    const feedUris = [['https://exa mple.com/feed/', '/?feed=rss']]
    const expected: Array<UriEntry> = [['https://example.com/?feed=rss']]

    expect(generateUrlCombinations(['https://example.com'], feedUris)).toEqual(expected)
  })
})

describe('generatePathUrlCombinations', () => {
  it('should resolve URIs relative to the base directory', () => {
    const value = generatePathUrlCombinations(['https://example.com/blog/'], ['/feed.xml', '/rss'])
    const expected: Array<UriEntry> = [
      'https://example.com/blog/feed.xml',
      'https://example.com/blog/rss',
    ]

    expect(value).toEqual(expected)
  })

  it('should normalize bases without trailing slash', () => {
    const value = generatePathUrlCombinations(['https://example.com/blog'], ['/feed.xml'])
    const expected: Array<UriEntry> = ['https://example.com/blog/feed.xml']

    expect(value).toEqual(expected)
  })

  it('should generate combinations for multiple bases in order', () => {
    const value = generatePathUrlCombinations(
      ['https://example.com/blog/', 'https://example.com/blog/2026/'],
      ['/feed.xml', '/rss.xml'],
    )
    const expected: Array<UriEntry> = [
      'https://example.com/blog/feed.xml',
      'https://example.com/blog/rss.xml',
      'https://example.com/blog/2026/feed.xml',
      'https://example.com/blog/2026/rss.xml',
    ]

    expect(value).toEqual(expected)
  })

  it('should append bare query URIs to the base directory', () => {
    const value = generatePathUrlCombinations(['https://example.com/blog/'], ['?format=rss'])
    const expected: Array<UriEntry> = ['https://example.com/blog/?format=rss']

    expect(value).toEqual(expected)
  })

  it('should resolve array entries as alternative groups', () => {
    const value = generatePathUrlCombinations(
      ['https://example.com/blog/'],
      [['/feed/rss/', '?feed=rss']],
    )
    const expected: Array<UriEntry> = [
      ['https://example.com/blog/feed/rss/', 'https://example.com/blog/?feed=rss'],
    ]

    expect(value).toEqual(expected)
  })

  it('should pass absolute URIs through unchanged', () => {
    const value = generatePathUrlCombinations(
      ['https://example.com/blog/'],
      ['https://feeds.example.com/rss.xml'],
    )
    const expected: Array<UriEntry> = ['https://feeds.example.com/rss.xml']

    expect(value).toEqual(expected)
  })

  it('should return empty array when bases are empty', () => {
    const value = generatePathUrlCombinations([], ['/feed.xml'])
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should return empty array for a base that does not parse', () => {
    const expected: Array<UriEntry> = []

    expect(generatePathUrlCombinations(['not-a-url'], ['/feed.xml'])).toEqual(expected)
  })
})

describe('getAncestorPathBases', () => {
  it('should return directory prefixes shallowest first', () => {
    const value = getAncestorPathBases('https://example.com/blog/post-slug/', 2)
    const expected = ['https://example.com/blog/', 'https://example.com/blog/post-slug/']

    expect(value).toEqual(expected)
  })

  it('should treat the last segment without trailing slash as a file', () => {
    const value = getAncestorPathBases('https://example.com/blog/post-slug', 2)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should use the directory of a file path', () => {
    const value = getAncestorPathBases('https://example.com/blog/post.html', 2)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should cap the number of segments at maxDepth', () => {
    const value = getAncestorPathBases('https://example.com/a/b/c/', 2)
    const expected = ['https://example.com/a/', 'https://example.com/a/b/']

    expect(value).toEqual(expected)
  })

  it('should return empty array for root URLs', () => {
    const value = getAncestorPathBases('https://example.com/', 2)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should return empty array when maxDepth is 0', () => {
    const value = getAncestorPathBases('https://example.com/blog/post-slug/', 0)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should ignore query strings and hashes', () => {
    const value = getAncestorPathBases('https://example.com/blog/?page=2#latest', 2)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should preserve ports', () => {
    const value = getAncestorPathBases('https://example.com:8080/blog/post/', 1)
    const expected = ['https://example.com:8080/blog/']

    expect(value).toEqual(expected)
  })

  it('should return empty array for invalid URLs', () => {
    const value = getAncestorPathBases('not-a-url', 2)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })
})

describe('extractSectionBaseUrls', () => {
  const sectionNames = ['blog', 'news', 'podcast']

  it('should extract same-origin section links', () => {
    const html = '<nav><a href="/blog">Blog</a><a href="/about">About</a></nav>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should resolve relative section links against the page <base href>', () => {
    const html = '<head><base href="https://example.com/"></head><a href="blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/2024/post.html', sectionNames)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should skip a section link a <base href> on another host moves off the page', () => {
    const html = '<head><base href="https://cdn.example.net/"></head><a href="blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/2024/post.html', sectionNames)

    expect(value).toHaveLength(0)
  })

  it('should handle absolute same-origin links', () => {
    const html = '<a href="https://example.com/news">News</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/news/']

    expect(value).toEqual(expected)
  })

  it('should read a section link behind a wrapper matchUrlFn removes', () => {
    const html = '<a href="https://wrapper.example.net/?u=https://example.com/blog">Blog</a>'
    const unwrapUrlFn: MatchUrlFn = (url) => {
      return url.replace('https://wrapper.example.net/?u=', '')
    }
    const value = extractSectionBaseUrls(
      html,
      'https://example.com/',
      sectionNames,
      undefined,
      undefined,
      unwrapUrlFn,
    )
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should keep the case of a section link matchUrlFn lowercases', () => {
    const html = '<a href="/Blog">Blog</a>'
    const lowercaseFn: MatchUrlFn = (url) => url.toLowerCase()
    const value = extractSectionBaseUrls(
      html,
      'https://example.com/',
      sectionNames,
      undefined,
      undefined,
      lowercaseFn,
    )
    const expected = ['https://example.com/Blog/']

    expect(value).toEqual(expected)
  })

  it('should not read a path on the page origin that only matchUrlFn makes a section', () => {
    const html = '<a href="/en/news">News</a>'
    const stripLocaleFn: MatchUrlFn = (url) => url.replace('/en/', '/')
    const value = extractSectionBaseUrls(
      html,
      'https://example.com/',
      sectionNames,
      undefined,
      undefined,
      stripLocaleFn,
    )

    expect(value).toHaveLength(0)
  })

  it('should read a section link when matchUrlFn answers a key without a scheme', () => {
    const html = '<a href="/blog">Blog</a>'
    const stripSchemeFn: MatchUrlFn = (url) => url.replace('https://', '')
    const value = extractSectionBaseUrls(
      html,
      'https://example.com/',
      sectionNames,
      undefined,
      undefined,
      stripSchemeFn,
    )
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should build a section base on the page origin, not the one matchUrlFn gives', () => {
    const html = '<a href="https://www.example.com/blog">Blog</a>'
    const stripWwwFn: MatchUrlFn = (url) => url.replace('://www.', '://')
    const value = extractSectionBaseUrls(
      html,
      'https://www.example.com/',
      sectionNames,
      undefined,
      undefined,
      stripWwwFn,
    )
    const expected = ['https://www.example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should read section links through resolveUrlFn', () => {
    const html = '<a href="https://example.org/blog">Blog</a>'
    const resolveUrlFn = (url: string, baseUrl?: string) => {
      return resolveUrl(url.replace('https://example.org/', '/'), baseUrl)
    }
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames, resolveUrlFn)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should keep a section link when resolveUrlFn moves the page to https', () => {
    const html = '<a href="/blog">Blog</a>'
    const resolveUrlFn = (url: string, baseUrl?: string) => {
      return resolveUrl(url, baseUrl)?.replace('http://', 'https://')
    }
    const value = extractSectionBaseUrls(html, 'http://example.com/', sectionNames, resolveUrlFn)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should ignore cross-origin links', () => {
    const html = '<a href="https://example.org/blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should ignore links with more than one path segment', () => {
    const html = '<a href="/blog/post-slug/">Post</a><a href="/en/blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should ignore links outside the section vocabulary', () => {
    const html = '<a href="/pricing">Pricing</a><a href="/team">Team</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should normalize trailing slash variants to one base', () => {
    const html = '<a href="/blog">Blog</a><a href="/blog/">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should match case-insensitively while preserving the original casing', () => {
    const html = '<a href="/Blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/Blog/']

    expect(value).toEqual(expected)
  })

  it('should resolve relative links against a deep base URL', () => {
    const html = '<a href="/blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/some/page/', sectionNames)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should collect multiple sections in document order', () => {
    const html = '<a href="/news">News</a><a href="/blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/news/', 'https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should count section links that differ only in case once, under the first spelling', () => {
    const html = '<a href="/Blog">Blog</a><a href="/blog">Blog</a><a href="/BLOG">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/Blog/']

    expect(value).toEqual(expected)
  })

  it('should ignore unparsable hrefs', () => {
    const html = '<a href="http://">Broken</a><a href="/blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected = ['https://example.com/blog/']

    expect(value).toEqual(expected)
  })

  it('should ignore anchors without href', () => {
    const html = '<a name="top">Top</a>'
    const value = extractSectionBaseUrls(html, 'https://example.com/', sectionNames)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should return empty array for invalid base URL', () => {
    const html = '<a href="/blog">Blog</a>'
    const value = extractSectionBaseUrls(html, 'not-a-url', sectionNames)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })

  it('should return empty array for empty content', () => {
    const value = extractSectionBaseUrls('', 'https://example.com/', sectionNames)
    const expected: Array<string> = []

    expect(value).toEqual(expected)
  })
})

describe('getWwwCounterpart', () => {
  it('should add www to non-www domain', () => {
    const value = 'https://example.com'
    const expected = 'https://www.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should remove www from www domain', () => {
    const value = 'https://www.example.com'
    const expected = 'https://example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should handle http protocol', () => {
    const value = 'http://example.com'
    const expected = 'http://www.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should preserve port numbers', () => {
    const value = 'https://example.com:8080'
    const expected = 'https://www.example.com:8080'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should add www to domain with existing subdomain', () => {
    const value = 'https://blog.example.com'
    const expected = 'https://www.blog.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should remove www from domain with other subdomain', () => {
    const value = 'https://www.blog.example.com'
    const expected = 'https://blog.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should ignore paths and query params in origin', () => {
    const value = 'https://example.com/path?query=1'
    const expected = 'https://www.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should return localhost as its own counterpart', () => {
    const value = 'https://localhost'
    const expected = 'https://localhost'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should return an IP address as its own counterpart', () => {
    const value = 'https://192.0.2.1:8080'
    const expected = 'https://192.0.2.1:8080'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should return www.com as its own counterpart', () => {
    const value = 'https://www.com'
    const expected = 'https://www.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should remove every leading www label', () => {
    const value = 'https://www.www.example.com'
    const expected = 'https://example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should add www to IDN domain', () => {
    const value = 'https://münchen.example.com'
    const expected = 'https://www.xn--mnchen-3ya.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should remove www from IDN domain', () => {
    const value = 'https://www.münchen.example.com'
    const expected = 'https://xn--mnchen-3ya.example.com'

    expect(getWwwCounterpart(value)).toBe(expected)
  })

  it('should throw for invalid base URL', () => {
    const throwing = () => getWwwCounterpart('not-a-url')

    expect(throwing).toThrow(TypeError)
  })
})

describe('getSubdomainVariants', () => {
  it('should generate single subdomain variant', () => {
    const value = 'https://example.com'
    const expected = ['https://blog.example.com']

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should generate multiple subdomain variants', () => {
    const value = 'https://example.com'
    const expected = [
      'https://blog.example.com',
      'https://feeds.example.com',
      'https://news.example.com',
    ]

    expect(getSubdomainVariants(value, ['blog', 'feeds', 'news'])).toEqual(expected)
  })

  it('should return root domain when prefix is empty string', () => {
    const value = 'https://www.example.com'
    const expected = ['https://example.com']

    expect(getSubdomainVariants(value, [''])).toEqual(expected)
  })

  it('should handle mix of empty and non-empty prefixes', () => {
    const value = 'https://www.example.com'
    const expected = ['https://example.com', 'https://blog.example.com']

    expect(getSubdomainVariants(value, ['', 'blog'])).toEqual(expected)
  })

  it('should preserve http protocol', () => {
    const value = 'http://example.com'
    const expected = ['http://blog.example.com']

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should preserve port numbers', () => {
    const value = 'https://example.com:8080'
    const expected = ['https://blog.example.com:8080']

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should strip existing subdomain and apply new ones', () => {
    const value = 'https://www.example.com'
    const expected = ['https://blog.example.com', 'https://feeds.example.com']

    expect(getSubdomainVariants(value, ['blog', 'feeds'])).toEqual(expected)
  })

  it('should handle multi-level existing subdomain', () => {
    const value = 'https://api.v2.example.com'
    const expected = ['https://blog.example.com']

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should keep the registered name under a co.uk suffix', () => {
    const value = 'https://www.example.co.uk'
    const expected = ['https://blog.example.co.uk']

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should keep the registered name under a com.au suffix', () => {
    const value = 'https://news.example.com.au'
    const expected = ['https://example.com.au', 'https://blog.example.com.au']

    expect(getSubdomainVariants(value, ['', 'blog'])).toEqual(expected)
  })

  it('should handle www in prefixes', () => {
    const value = 'https://example.com'
    const expected = ['https://www.example.com']

    expect(getSubdomainVariants(value, ['www'])).toEqual(expected)
  })

  it('should return empty array for empty prefix array', () => {
    const value = 'https://example.com'
    const expected: Array<string> = []

    expect(getSubdomainVariants(value, [])).toEqual(expected)
  })

  it('should return empty array for localhost', () => {
    const value = 'http://localhost'
    const expected: Array<string> = []

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should return empty array for IP addresses', () => {
    const value = 'http://192.168.1.1'
    const expected: Array<string> = []

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should return empty array for localhost with port', () => {
    const value = 'http://localhost:3000'
    const expected: Array<string> = []

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should return empty array for single-label hostname', () => {
    const value = 'http://intranet'
    const expected: Array<string> = []

    expect(getSubdomainVariants(value, ['blog'])).toEqual(expected)
  })

  it('should return empty array for invalid base URL', () => {
    const expected: Array<string> = []

    expect(getSubdomainVariants('not-a-url', ['blog'])).toEqual(expected)
  })
})
