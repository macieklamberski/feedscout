import { describe, expect, it } from 'bun:test'
import { normalizeUrl, trimUrlValues } from 'trousse'
import type {
  DiscoverEnrichFn,
  DiscoverExtractFn,
  DiscoverResolveSiteUrlFn,
  DiscoverResult,
  FetchFn,
  ResolveUrlFn,
} from '../common/types.js'
import type { PlatformHandler } from '../common/uris/platform/types.js'
import { discoverFavicons } from './index.js'
import type { FaviconResult } from './types.js'

const createMockFetch = (responses: Record<string, string>): FetchFn => {
  return (url: string) => {
    const found = url in responses
    const body = responses[url] ?? ''
    // Mocked image endpoints use the 'binary' placeholder body. Serve them with
    // an image content-type so they pass favicon image validation.
    const headers = new Headers(body === 'binary' ? { 'content-type': 'image/x-icon' } : {})

    return {
      url,
      body,
      headers,
      status: found ? 200 : 404,
    }
  }
}

describe('discoverFavicons', () => {
  it('should discover favicons from html link tags', async () => {
    const html = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com': html,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicons from headers', async () => {
    const mockFetch: FetchFn = async (url: string) => ({
      headers: new Headers({
        link: '</favicon.png>; rel="icon"',
        ...(url.endsWith('.png') ? { 'content-type': 'image/png' } : {}),
      }),
      body: '',
      url,
      status: 200,
    })
    const result = await discoverFavicons('https://example.com', {
      methods: ['headers'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.png', isValid: true, method: 'headers' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicons from guess paths', async () => {
    const mockFetch = createMockFetch({
      'https://example.com': '',
      'https://example.com/favicon.ico': 'binary',
      'https://example.com/favicon.png': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: ['guess'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'guess' },
      { url: 'https://example.com/favicon.png', isValid: true, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should use all default methods', async () => {
    const html = '<link rel="apple-touch-icon" href="/apple-touch-icon.png">'
    const mockFetch = createMockFetch({
      'https://example.com': html,
      'https://example.com/apple-touch-icon.png': 'binary',
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', { fetchFn: mockFetch })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/apple-touch-icon.png', isValid: true, method: 'html' },
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should deduplicate URLs across methods', async () => {
    const html = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com': html,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: ['html', 'guess'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should filter out invalid URLs', async () => {
    const mockFetch = createMockFetch({
      'https://example.com': '',
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: { guess: { uris: ['/favicon.ico', '/nonexistent.png'] } },
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return invalid results when includeInvalid is true', async () => {
    const mockFetch = createMockFetch({
      'https://example.com': '',
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: { guess: { uris: ['/favicon.ico', '/missing.png'] } },
      fetchFn: mockFetch,
      includeInvalid: true,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'guess' },
      { url: 'https://example.com/missing.png', isValid: false, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should work with input object containing content', async () => {
    const html = '<link rel="icon" href="https://example.com/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com', content: html },
      { methods: ['html'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return empty array when no favicons found', async () => {
    const mockFetch = createMockFetch({
      'https://example.com': '<html></html>',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: ['html'],
      fetchFn: mockFetch,
    })

    expect(result).toHaveLength(0)
  })

  it('should use custom guess paths', async () => {
    const mockFetch = createMockFetch({
      'https://example.com': '',
      'https://example.com/custom-icon.png': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: { guess: { uris: ['/custom-icon.png'] } },
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/custom-icon.png', isValid: true, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicon from github platform handler', async () => {
    const mockFetch = createMockFetch({
      'https://github.com/octocat': '<html></html>',
      'https://github.com/octocat.png': 'binary',
    })
    const result = await discoverFavicons('https://github.com/octocat', {
      methods: ['platform'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://github.com/octocat.png', isValid: true, method: 'platform' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicon from mastodon platform handler', async () => {
    const avatarUrl = 'https://files.example.com/accounts/avatars/000/123/original/avatar.png'
    const mockFetch = createMockFetch({
      'https://example.com/@user':
        '<html><head><meta name="generator" content="Mastodon v4.2.0"></head></html>',
      'https://example.com/api/v1/accounts/lookup?acct=user': JSON.stringify({
        avatar: avatarUrl,
      }),
      [avatarUrl]: 'binary',
    })
    const result = await discoverFavicons('https://example.com/@user', {
      methods: ['platform'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: avatarUrl, isValid: true, method: 'platform' },
    ]

    expect(result).toEqual(expected)
  })

  it('should not call the mastodon API when enrichFn is false', async () => {
    const requestedUrls: Array<string> = []
    const mockFetch = createMockFetch({
      'https://example.com/@user':
        '<html><head><meta name="generator" content="Mastodon v4.2.0"></head></html>',
    })
    const recordingFetch: FetchFn = (url, options) => {
      requestedUrls.push(url)

      return mockFetch(url, options)
    }

    await discoverFavicons('https://example.com/@user', {
      methods: ['platform'],
      fetchFn: recordingFetch,
      enrichFn: false,
    })

    expect(requestedUrls).toEqual(['https://example.com/@user'])
  })

  it('should not call the mastodon API when enrichFn of the platform method is false', async () => {
    const requestedUrls: Array<string> = []
    const mockFetch = createMockFetch({
      'https://example.com/@user':
        '<html><head><meta name="generator" content="Mastodon v4.2.0"></head></html>',
    })
    const recordingFetch: FetchFn = (url, options) => {
      requestedUrls.push(url)

      return mockFetch(url, options)
    }

    await discoverFavicons('https://example.com/@user', {
      methods: { platform: { enrichFn: false } },
      fetchFn: recordingFetch,
    })

    expect(requestedUrls).toEqual(['https://example.com/@user'])
  })

  it('should discover favicon from bluesky platform handler', async () => {
    const avatarUrl = 'https://cdn.bsky.app/img/avatar/plain/did:plc:abc123/avatar.jpg'
    const mockFetch = createMockFetch({
      'https://bsky.app/profile/user.bsky.social': '<html></html>',
      'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=user.bsky.social':
        JSON.stringify({ avatar: avatarUrl }),
      [avatarUrl]: 'binary',
    })
    const result = await discoverFavicons('https://bsky.app/profile/user.bsky.social', {
      methods: ['platform'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: avatarUrl, isValid: true, method: 'platform' },
    ]

    expect(result).toEqual(expected)
  })

  it('should resolve a relative link on the site page against the site, not the feed', async () => {
    const feed = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <title>Example</title>
          <link>https://example.com/</link>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://feeds.example.org/example': feed,
      'https://example.com/': '<link rel="icon" href="/favicon.ico">',
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://feeds.example.org/example', {
      methods: ['html'],
      fetchFn: mockFetch,
    })

    expect(result.map((favicon) => favicon.url)).toEqual(['https://example.com/favicon.ico'])
  })

  it('should resolve a relative link in the site page headers against the site, not the feed', async () => {
    const feed = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <title>Example</title>
          <link>https://example.com/</link>
        </channel>
      </rss>
    `
    const mockFetch: FetchFn = async (url: string) => ({
      headers: new Headers({
        ...(url === 'https://example.com/' ? { link: '</favicon.png>; rel="icon"' } : {}),
        ...(url.endsWith('.png') ? { 'content-type': 'image/png' } : {}),
      }),
      body: url === 'https://feeds.example.org/example' ? feed : '',
      url,
      status: 200,
    })
    const result = await discoverFavicons('https://feeds.example.org/example', {
      methods: ['headers'],
      fetchFn: mockFetch,
    })

    expect(result.map((favicon) => favicon.url)).toEqual(['https://example.com/favicon.png'])
  })

  it('should resolve a relative icon in the feed against the feed, not the site', async () => {
    const feed = `
      <?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example</title>
        <id>example</id>
        <icon>/icon.png</icon>
        <link rel="alternate" href="https://example.com/" />
      </feed>
    `
    const mockFetch = createMockFetch({
      'https://feeds.example.org/example': feed,
      'https://example.com/': '<html></html>',
      'https://feeds.example.org/icon.png': 'binary',
    })
    const result = await discoverFavicons('https://feeds.example.org/example', {
      methods: ['feed'],
      fetchFn: mockFetch,
    })

    expect(result.map((favicon) => favicon.url)).toEqual(['https://feeds.example.org/icon.png'])
  })

  it('should scan the site origin when the feed site link is malformed', async () => {
    const feed = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <title>Example</title>
          <link>http://[malformed</link>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/blog/feed.xml': feed,
      'https://example.com': '<link rel="icon" href="/favicon.ico">',
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com/blog/feed.xml', {
      methods: ['html'],
      fetchFn: mockFetch,
    })

    expect(result.map((favicon) => favicon.url)).toEqual(['https://example.com/favicon.ico'])
  })

  it('should discover favicon from Atom feed content', async () => {
    const atomContent = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example</title>
        <icon>https://example.com/icon.png</icon>
        <id>urn:uuid:1</id>
        <updated>2024-01-01T00:00:00Z</updated>
      </feed>
    `
    const mockFetch = createMockFetch({
      'https://example.com/icon.png': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.xml', content: atomContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/icon.png', isValid: true, method: 'feed' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicon from JSON Feed content', async () => {
    const jsonContent = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example',
      favicon: 'https://example.com/favicon.ico',
      icon: 'https://example.com/icon.png',
      items: [],
    })
    const mockFetch = createMockFetch({
      'https://example.com/favicon.ico': 'binary',
      'https://example.com/icon.png': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.json', content: jsonContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'feed' },
      { url: 'https://example.com/icon.png', isValid: true, method: 'feed' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover podcast artwork from RSS feed content', async () => {
    const rssContent = `
      <?xml version="1.0"?>
      <rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
        <channel>
          <title>Example</title>
          <link>https://example.com</link>
          <itunes:image href="https://example.com/artwork.jpg" />
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/artwork.jpg': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.xml', content: rssContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/artwork.jpg', isValid: true, method: 'feed' },
    ]

    expect(result).toEqual(expected)
  })

  it('should not discover the RSS channel logo from RSS feed content', async () => {
    const rssContent = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <title>Example</title>
          <link>https://example.com</link>
          <image>
            <url>https://example.com/logo.png</url>
            <title>Example</title>
            <link>https://example.com</link>
          </image>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/logo.png': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.xml', content: rssContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )

    expect(result).toHaveLength(0)
  })

  it('should discover podcast artwork after the icon from Atom feed content', async () => {
    const atomContent = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
        <title>Example</title>
        <icon>https://example.com/icon.png</icon>
        <itunes:image href="https://example.com/artwork.jpg" />
        <id>urn:uuid:1</id>
        <updated>2024-01-01T00:00:00Z</updated>
      </feed>
    `
    const mockFetch = createMockFetch({
      'https://example.com/icon.png': 'binary',
      'https://example.com/artwork.jpg': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.xml', content: atomContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/icon.png', isValid: true, method: 'feed' },
      { url: 'https://example.com/artwork.jpg', isValid: true, method: 'feed' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return empty array from feed method for RSS content', async () => {
    const rssContent = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <title>Example</title>
          <link>https://example.com</link>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({})
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.xml', content: rssContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )

    expect(result).toHaveLength(0)
  })

  it('should return empty array from feed method for RDF content', async () => {
    const rdfContent = `
      <?xml version="1.0"?>
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/">
        <channel rdf:about="https://example.com/">
          <title>Example</title>
          <link>https://example.com</link>
        </channel>
      </rdf:RDF>
    `
    const mockFetch = createMockFetch({})
    const result = await discoverFavicons(
      { url: 'https://example.com/feed.rdf', content: rdfContent },
      { methods: ['feed'], fetchFn: mockFetch },
    )

    expect(result).toHaveLength(0)
  })

  it('should return empty array for invalid URLs', async () => {
    const mockFetch = createMockFetch({})
    const result = await discoverFavicons('not-a-valid-url', {
      methods: ['html'],
      fetchFn: mockFetch,
    })

    expect(result).toHaveLength(0)
  })

  it('should recognize direct favicon URL via image content-type', async () => {
    const mockFetch: FetchFn = async (url: string) => ({
      headers: new Headers({ 'content-type': 'image/png' }),
      body: 'binary',
      url,
      status: 200,
    })
    const result = await discoverFavicons('https://example.com/icon.png', { fetchFn: mockFetch })
    const expected = [{ url: 'https://example.com/icon.png', isValid: true }]

    expect(result).toEqual(expected)
  })

  it('should recognize direct SVG favicon via content', async () => {
    const svgContent = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'
    const mockFetch: FetchFn = async (url: string) => ({
      headers: new Headers(),
      body: svgContent,
      url,
      status: 200,
    })
    const result = await discoverFavicons('https://example.com/icon.svg', { fetchFn: mockFetch })
    const expected = [{ url: 'https://example.com/icon.svg', isValid: true }]

    expect(result).toEqual(expected)
  })

  it('should recognize SVG favicon from object input without headers', async () => {
    const svgContent = '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'
    const mockFetch = createMockFetch({})
    const result = await discoverFavicons(
      { url: 'https://example.com/icon.svg', content: svgContent },
      { fetchFn: mockFetch },
    )
    const expected = [{ url: 'https://example.com/icon.svg', isValid: true }]

    expect(result).toEqual(expected)
  })

  it('should not recognize HTML page with embedded SVG as direct favicon', async () => {
    const html =
      '<html><body><svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg></body></html>'
    const mockFetch = createMockFetch({})
    const result = await discoverFavicons(
      { url: 'https://example.com', content: html },
      { methods: ['guess'], fetchFn: mockFetch },
    )

    expect(result).toHaveLength(0)
  })

  it('should discover favicons from site HTML when given RSS feed URL', async () => {
    const rssContent = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <title>Example</title>
          <link>https://example.com</link>
        </channel>
      </rss>
    `
    const siteHtml = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com/feed.xml': rssContent,
      'https://example.com/': siteHtml,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com/feed.xml', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicons from site HTML when given Atom feed URL', async () => {
    const atomContent = `
      <?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example</title>
        <link rel="alternate" href="https://example.com"/>
      </feed>
    `
    const siteHtml = '<link rel="icon" href="/icon.png">'
    const mockFetch = createMockFetch({
      'https://example.com/feed.xml': atomContent,
      'https://example.com/': siteHtml,
      'https://example.com/icon.png': 'binary',
    })
    const result = await discoverFavicons('https://example.com/feed.xml', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/icon.png', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicons from site HTML when Atom feed has fragment-only alternate link', async () => {
    const atomContent = `
      <?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example</title>
        <link rel="alternate" href="#respond"/>
      </feed>
    `
    const siteHtml = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com/feed.xml': atomContent,
      'https://example.com': siteHtml,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com/feed.xml', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should discover favicons from site HTML when given JSON Feed URL', async () => {
    const jsonContent = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example',
      home_page_url: 'https://example.com',
      items: [],
    })
    const siteHtml = '<link rel="icon" href="/favicon.svg">'
    const mockFetch = createMockFetch({
      'https://example.com/feed.json': jsonContent,
      'https://example.com/': siteHtml,
      'https://example.com/favicon.svg': 'binary',
    })
    const result = await discoverFavicons('https://example.com/feed.json', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.svg', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should scan the site origin when the feed names its own url and the input has a # part', async () => {
    const mockFetch = createMockFetch({
      'https://example.com/feed#latest':
        '<rss version="2.0"><channel><title>News</title><link>https://example.com/feed</link></channel></rss>',
      'https://example.com': '<link rel="icon" href="/brand.svg">',
      'https://example.com/brand.svg': 'binary',
    })
    const value = await discoverFavicons('https://example.com/feed#latest', {
      methods: ['html'],
      fetchFn: mockFetch,
    })

    expect(value.map((result) => result.url)).toEqual(['https://example.com/brand.svg'])
  })

  it('should fall back to origin when feed has no site URL', async () => {
    const atomContent = `
      <?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example</title>
      </feed>
    `
    const siteHtml = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com/feed.xml': atomContent,
      'https://example.com': siteHtml,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com/feed.xml', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return results from both feed and html methods when given feed URL', async () => {
    const atomContent = `
      <?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example</title>
        <icon>https://example.com/feed-icon.png</icon>
        <link rel="alternate" href="https://example.com"/>
      </feed>
    `
    const siteHtml = '<link rel="icon" href="/site-icon.png">'
    const mockFetch = createMockFetch({
      'https://example.com/feed.xml': atomContent,
      'https://example.com/': siteHtml,
      'https://example.com/feed-icon.png': 'binary',
      'https://example.com/site-icon.png': 'binary',
    })
    const result = await discoverFavicons('https://example.com/feed.xml', {
      methods: ['feed', 'html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/feed-icon.png', isValid: true, method: 'feed' },
      { url: 'https://example.com/site-icon.png', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should not trigger site resolution for non-feed input', async () => {
    const html = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com': html,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: ['html'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should proceed gracefully when site URL fetch fails', async () => {
    const rssContent = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel>
          <link>https://dead-site.example.org</link>
        </channel>
      </rss>
    `
    const mockFetch: FetchFn = (url: string) => {
      if (url === 'https://dead-site.example.org') {
        return Promise.reject(new Error('Connection refused'))
      }

      return Promise.resolve({
        headers: new Headers(),
        body: url === 'https://example.com/feed.xml' ? rssContent : '',
        url,
        status: 200,
      })
    }
    const result = await discoverFavicons('https://example.com/feed.xml', {
      methods: ['html'],
      fetchFn: mockFetch,
    })

    expect(result).toHaveLength(0)
  })

  it('should fall back to guess method when initial URL fetch throws', async () => {
    const pngContent = '\x89PNG\r\n\x1a\n'
    const mockFetch: FetchFn = (url: string) => {
      if (url === 'https://example.com/') {
        throw new Error('Connection refused')
      }

      return Promise.resolve({
        headers: new Headers(),
        body: url === 'https://example.com/favicon.ico' ? pngContent : '',
        url,
        status: url === 'https://example.com/favicon.ico' ? 200 : 404,
      })
    }
    const result = await discoverFavicons('https://example.com/', {
      methods: ['guess'],
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return both icons of one SVG that differ only after the hash', async () => {
    const mockFetch: FetchFn = (url) => {
      return {
        url,
        body: '',
        headers: new Headers({ 'content-type': 'image/svg+xml' }),
        status: 200,
      }
    }
    const content = `
      <link rel="icon" href="/icons.svg#light">
      <link rel="icon" href="/icons.svg#dark">
    `
    const result = await discoverFavicons(
      { url: 'https://example.com/', content },
      { methods: ['html'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/icons.svg#light', isValid: true, method: 'html' },
      { url: 'https://example.com/icons.svg#dark', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return each icon of one file when the response url has no hash', async () => {
    const mockFetch: FetchFn = () => ({
      url: 'https://example.com/icons.svg',
      body: '',
      headers: new Headers({ 'content-type': 'image/svg+xml' }),
      status: 200,
    })
    const content = `
      <link rel="icon" href="/icons.svg#light">
      <link rel="icon" href="/icons.svg#dark">
    `
    const result = await discoverFavicons(
      { url: 'https://example.com/', content },
      { methods: ['html'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/icons.svg#light', isValid: true, method: 'html' },
      { url: 'https://example.com/icons.svg#dark', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should return each icon of one file after a permanent redirect', async () => {
    const mockFetch: FetchFn = (url) => ({
      url: 'https://example.com/new/icons.svg',
      body: '',
      headers: new Headers({ 'content-type': 'image/svg+xml' }),
      status: 200,
      redirects: [{ url: url.split('#')[0], status: 301 }],
    })
    const content = `
      <link rel="icon" href="/icons.svg#light">
      <link rel="icon" href="/icons.svg#dark">
    `
    const result = await discoverFavicons(
      { url: 'https://example.com/', content },
      { methods: ['html'], fetchFn: mockFetch },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/new/icons.svg#light', isValid: true, method: 'html' },
      { url: 'https://example.com/new/icons.svg#dark', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should use custom extractFn to validate results', async () => {
    const mockFetch = createMockFetch({
      'https://example.com': '',
      'https://example.com/favicon.ico': 'binary',
    })
    const extractFn: DiscoverExtractFn<FaviconResult> = (input) => ({
      url: input.url,
      isValid: input.url.endsWith('.png'),
    })
    const result = await discoverFavicons('https://example.com', {
      methods: { guess: { uris: ['/favicon.ico', '/favicon.png'] } },
      fetchFn: mockFetch,
      extractFn,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.png', isValid: true, method: 'guess' },
    ]

    expect(result).toEqual(expected)
  })

  it('should use custom resolveUrlFn to rewrite discovered URLs', async () => {
    const html = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com': html,
      'https://cdn.example.com/favicon.ico': 'binary',
    })
    const resolveUrlFn: ResolveUrlFn = (url) => {
      return url === '/favicon.ico' ? 'https://cdn.example.com/favicon.ico' : url
    }
    const result = await discoverFavicons('https://example.com', {
      methods: ['html'],
      fetchFn: mockFetch,
      resolveUrlFn,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://cdn.example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should use custom resolveSiteUrlFn to discover from resolved site', async () => {
    const siteHtml = '<link rel="icon" href="https://example.com/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://blog.example.com/page': '<html><body>Post</body></html>',
      'https://example.com': siteHtml,
      'https://example.com/favicon.ico': 'binary',
    })
    const resolveSiteUrlFn: DiscoverResolveSiteUrlFn = () => 'https://example.com'
    const result = await discoverFavicons('https://blog.example.com/page', {
      methods: ['html'],
      fetchFn: mockFetch,
      resolveSiteUrlFn,
    })
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://example.com/favicon.ico', isValid: true, method: 'html' },
    ]

    expect(result).toEqual(expected)
  })

  it('should validate URIs from enrichFn with the platform method', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url) => [{ platform: 'example', id: 'alice', url }],
    }
    const enrichFn: DiscoverEnrichFn = () => ['https://cdn.example.com/alice.png']
    const mockFetch = createMockFetch({
      'https://cdn.example.com/alice.png': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/@alice', content: '<html></html>' },
      {
        methods: { platform: { handlers: [handler] } },
        fetchFn: mockFetch,
        enrichFn,
      },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://cdn.example.com/alice.png', isValid: true, method: 'platform' },
    ]

    expect(result).toEqual(expected)
  })

  it('should use enrichFn of the platform method over the one at the root', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url) => [{ platform: 'example', id: 'alice', url }],
    }
    const mockFetch = createMockFetch({
      'https://cdn.example.com/alice.png': 'binary',
      'https://cdn.example.com/default.png': 'binary',
    })
    const result = await discoverFavicons(
      { url: 'https://example.com/@alice', content: '<html></html>' },
      {
        methods: {
          platform: {
            handlers: [handler],
            enrichFn: () => ['https://cdn.example.com/alice.png'],
          },
        },
        fetchFn: mockFetch,
        enrichFn: () => ['https://cdn.example.com/default.png'],
      },
    )
    const expected: Array<DiscoverResult<FaviconResult>> = [
      { url: 'https://cdn.example.com/alice.png', isValid: true, method: 'platform' },
    ]

    expect(result).toEqual(expected)
  })

  it('should resolve a page by its URL as given, not as a custom matchUrlFn gives it', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url) => {
        receivedUrls.push(url)

        return []
      },
    }
    const value = {
      url: 'https://example.com/r//programming///hot',
      content: '<html></html>',
    }
    const expected = ['https://example.com/r//programming///hot']

    await discoverFavicons(value, {
      methods: { platform: { handlers: [handler] } },
      fetchFn: createMockFetch({}),
      matchUrlFn: (url) => trimUrlValues(normalizeUrl(url, { collapseSlashes: true })),
    })

    expect(receivedUrls).toEqual(expected)
  })

  it('should pass platform handlers the resolve of a custom repairUrlFn', async () => {
    const resolvedUrls: Array<string | undefined> = []
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url, { resolveUrlFn } = {}) => {
        resolvedUrls.push(resolveUrlFn?.('feed://example.com/icon.png', url))

        return []
      },
    }
    const value = {
      url: 'https://example.com/',
      content: '<html></html>',
    }
    const expected = [undefined]

    await discoverFavicons(value, {
      methods: { platform: { handlers: [handler] } },
      fetchFn: createMockFetch({}),
      repairUrlFn: (url) => url,
    })

    expect(resolvedUrls).toEqual(expected)
  })

  it('should return empty array for empty methods array', async () => {
    const html = '<link rel="icon" href="/favicon.ico">'
    const mockFetch = createMockFetch({
      'https://example.com': html,
      'https://example.com/favicon.ico': 'binary',
    })
    const result = await discoverFavicons('https://example.com', {
      methods: [],
      fetchFn: mockFetch,
    })

    expect(result).toHaveLength(0)
  })
})
