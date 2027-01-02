import { describe, expect, it } from 'bun:test'
import { normalizeUrl, trimUrlValues } from 'trousse'
import type {
  DiscoverExtractFn,
  DiscoverResult,
  FetchFn,
  FetchFnOptions,
  ResolveUrlFn,
} from '../common/types.js'
import type { PlatformHandler } from '../common/uris/platform/types.js'
import { defaultPlatformOptions, urisBalanced, urisComprehensive, urisMinimal } from './defaults.js'
import { createEnrichFeedFn } from './enrich.js'
import { discoverFeeds } from './index.js'
import type { FeedResult } from './types.js'

const createMockFetch = (responses: Record<string, string>): FetchFn => {
  return async (url: string) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: 200,
  })
}

describe('discoverFeeds', () => {
  it('should use all methods by default when options not provided', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test RSS</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/feed': rss,
    })
    const result = await discoverFeeds('https://example.com', { fetchFn: mockFetch })
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should resolve the site link of a feed through a custom repairUrlFn', async () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <rss version="2.0">
          <channel>
            <title>Test RSS</title>
            <link>feed://example.com/</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `,
    }
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed.xml',
        isValid: true,
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
      },
    ]

    const feeds = await discoverFeeds(value, {
      fetchFn: createMockFetch({}),
      repairUrlFn: (url) => url,
    })

    expect(feeds).toEqual(expected)
  })

  it('should fetch the input with an HTML accept header', async () => {
    const receivedHeaders: Record<string, FetchFnOptions['headers']> = {}
    const recordingFetchFn: FetchFn = (url, options) => {
      receivedHeaders[url] = options?.headers

      return createMockFetch({})(url)
    }

    await discoverFeeds('https://example.com', {
      methods: { guess: { uris: ['/feed'] } },
      fetchFn: recordingFetchFn,
    })

    const accept = new Headers(receivedHeaders['https://example.com']).get('accept')

    expect(accept).toStartWith('text/html')
  })

  it('should fetch candidates with a feed accept header', async () => {
    const receivedHeaders: Record<string, FetchFnOptions['headers']> = {}
    const recordingFetchFn: FetchFn = (url, options) => {
      receivedHeaders[url] = options?.headers

      return createMockFetch({})(url)
    }

    await discoverFeeds('https://example.com', {
      methods: { guess: { uris: ['/feed'] } },
      fetchFn: recordingFetchFn,
    })

    const accept = new Headers(receivedHeaders['https://example.com/feed']).get('accept')

    expect(accept).toStartWith('application/atom+xml')
  })

  it('should fetch candidates without a wildcard in the accept header', async () => {
    const receivedHeaders: Record<string, FetchFnOptions['headers']> = {}
    const recordingFetchFn: FetchFn = (url, options) => {
      receivedHeaders[url] = options?.headers

      return createMockFetch({})(url)
    }

    await discoverFeeds('https://example.com', {
      methods: { guess: { uris: ['/feed'] } },
      fetchFn: recordingFetchFn,
    })

    const accept = new Headers(receivedHeaders['https://example.com/feed']).get('accept')

    expect(accept).not.toContain('*/*')
  })

  it('should find feeds at ancestor paths when the page has no feed hints', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Blog RSS</title>
          <link>https://example.com/blog/</link>
          <description>Blog feed</description>
        </channel>
      </rss>
    `
    const html = `
      <html>
        <head><title>Post</title></head>
        <body><a href="/blog/">Blog</a></body>
      </html>
    `
    const mockFetch = createMockFetch({
      'https://example.com/blog/post-slug/': html,
      'https://example.com/blog/feed.xml': rss,
    })
    const value = await discoverFeeds('https://example.com/blog/post-slug/', {
      fetchFn: mockFetch,
    })
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/blog/feed.xml',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Blog RSS',
        description: 'Blog feed',
        siteUrl: 'https://example.com/blog/',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should find feeds under linked sections when the root has no feed hints', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Blog RSS</title>
          <link>https://example.com/blog</link>
          <description>Blog feed</description>
        </channel>
      </rss>
    `
    const html = `
      <html>
        <head><title>Home</title></head>
        <body><nav><a href="/blog">Blog</a><a href="/about">About</a></nav></body>
      </html>
    `
    const mockFetch = createMockFetch({
      'https://example.com/': html,
      'https://example.com/blog/rss.xml': rss,
    })
    const value = await discoverFeeds('https://example.com/', { fetchFn: mockFetch })
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/blog/rss.xml',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Blog RSS',
        description: 'Blog feed',
        siteUrl: 'https://example.com/blog',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should find valid feeds using guess method with default URIs', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test RSS</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const atom = `
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Test Atom</title>
        <link rel="alternate" href="https://example.com"/>
        <subtitle>Test feed</subtitle>
      </feed>
    `
    const mockFetch = createMockFetch({
      'https://example.com/feed': rss,
      'https://example.com/atom': atom,
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: { guess: { uris: ['/feed', '/atom', '/rss'] } },
        fetchFn: mockFetch,
      },
    )
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
      {
        url: 'https://example.com/atom',
        isValid: true,
        method: 'guess',
        format: 'atom',
        title: 'Test Atom',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should detect feed format from content', async () => {
    const mockFetch = createMockFetch({
      'https://example.com/feed': `

        <rss version="2.0">
          <channel>
            <title>Test RSS</title>
            <link>https://example.com</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `,
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: { guess: { uris: ['/feed'] } },
        fetchFn: mockFetch,
      },
    )
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should work with minimal feed URIs array', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test RSS</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/feed': rss,
      'https://example.com/rss': rss,
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: { guess: { uris: urisMinimal } },
        fetchFn: mockFetch,
      },
    )
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
      {
        url: 'https://example.com/rss',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should work with balanced feed URIs array', async () => {
    const mockFetch = createMockFetch({
      'https://example.com/feed.json': JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Test JSON Feed',
        home_page_url: 'https://example.com',
        description: 'Test feed',
        items: [],
      }),
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: { guess: { uris: urisBalanced } },
        fetchFn: mockFetch,
      },
    )
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed.json',
        isValid: true,
        method: 'guess',
        format: 'json',
        title: 'Test JSON Feed',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should work with comprehensive feed URIs array', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test RSS</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/?feed=rss': rss,
      'https://example.com/feeds/posts/default': rss,
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: { guess: { uris: urisComprehensive } },
        fetchFn: mockFetch,
      },
    )
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/?feed=rss',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
      {
        url: 'https://example.com/feeds/posts/default',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should test additional base URLs alongside main baseUrl', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test RSS</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://example.com/feed': rss,
      'https://www.example.com/feed': rss,
      'https://blog.example.com/feed': rss,
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: {
          guess: {
            uris: ['/feed'],
            additionalBaseUrls: ['https://www.example.com', 'https://blog.example.com'],
          },
        },
        fetchFn: mockFetch,
      },
    )
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
      {
        url: 'https://www.example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
      {
        url: 'https://blog.example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://example.com',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should return empty array when methods is empty array', async () => {
    const mockFetch = createMockFetch({
      'https://example.com/feed': '<rss><channel><title>Test</title></channel></rss>',
    })
    const result = await discoverFeeds(
      { url: 'https://example.com' },
      {
        methods: [],
        fetchFn: mockFetch,
      },
    )

    expect(result).toHaveLength(0)
  })

  it('should fall back to guess method when initial URL fetch throws', async () => {
    const rssContent = `
      <?xml version="1.0"?>
      <rss version="2.0">
        <channel><title>Test</title></channel>
      </rss>
    `
    const fetchFn: FetchFn = (url: string) => {
      if (url === 'https://example.com/') {
        throw new Error('Connection refused')
      }

      return Promise.resolve({
        headers: new Headers(),
        body: url === 'https://example.com/feed.xml' ? rssContent : '',
        url,
        status: url === 'https://example.com/feed.xml' ? 200 : 404,
      })
    }
    const result = await discoverFeeds('https://example.com/', {
      methods: ['guess'],
      fetchFn,
    })
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed.xml',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test',
        description: undefined,
        siteUrl: undefined,
      },
    ]

    expect(result).toEqual(expected)
  })

  describe('input that is an empty feed', () => {
    const emptyFeed = `
      <?xml version="1.0" encoding="UTF-8"?>
      <rss xmlns:activity="http://activitystrea.ms/spec/1.0/" version="2.0">
        <channel>
          <title/>
          <link/>
          <description/>
        </channel>
      </rss>
    `
    const otherFeed = `
      <rss version="2.0">
        <channel>
          <title>Other blog</title>
        </channel>
      </rss>
    `

    it('should return no guess for a Naver address that answers with an empty feed', async () => {
      const value = 'https://blog.rss.naver.com/blogRssForDomain.nhn?domainUrl=http://example.com'
      const fetchFn = createMockFetch({
        [value]: emptyFeed,
        'https://blog.rss.naver.com/index.xml': otherFeed,
      })

      expect(await discoverFeeds(value, { fetchFn })).toHaveLength(0)
    })

    it('should return the guesses for an address that answers 404 with an empty feed', async () => {
      const value = {
        url: 'https://example.com/category/news/feed/',
        content: emptyFeed,
        headers: new Headers(),
        status: 404,
      }
      const fetchFn = createMockFetch({ 'https://example.com/feed': otherFeed })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Other blog',
        },
      ]

      expect(await discoverFeeds(value, { fetchFn })).toEqual(expected)
    })

    it('should return the guesses for the site page a custom resolveSiteUrlFn names', async () => {
      const value = {
        url: 'https://feeds.example.com/alice',
        content: emptyFeed,
        headers: new Headers(),
      }
      const fetchFn = createMockFetch({
        'https://example.com/': '<html></html>',
        'https://example.com/feed': otherFeed,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Other blog',
        },
      ]

      const feeds = await discoverFeeds(value, {
        fetchFn,
        resolveSiteUrlFn: () => 'https://example.com/',
      })

      expect(feeds).toEqual(expected)
    })
  })

  it('should use custom extractFn when provided', async () => {
    const mockFetch = createMockFetch({
      'https://example.com/feed': '<data>opaque payload</data>',
    })
    const extractFn: DiscoverExtractFn<FeedResult> = ({ url }) => ({
      url,
      isValid: true,
      format: 'rss',
      title: 'Custom Extract',
    })
    const result = await discoverFeeds('https://example.com', {
      methods: { guess: { uris: ['/feed'] } },
      fetchFn: mockFetch,
      extractFn,
    })
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Custom Extract',
      },
    ]

    expect(result).toEqual(expected)
  })

  it('should use custom resolveUrlFn when provided', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test RSS</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const mockFetch = createMockFetch({
      'https://feeds.example.com/feed': rss,
    })
    const resolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
      const resolved = new URL(url, baseUrl)

      resolved.hostname = 'feeds.example.com'

      return resolved.href
    }
    const result = await discoverFeeds('https://example.com', {
      methods: { guess: { uris: ['/feed'] } },
      fetchFn: mockFetch,
      resolveUrlFn,
    })
    const expected: Array<DiscoverResult<FeedResult>> = [
      {
        url: 'https://feeds.example.com/feed',
        isValid: true,
        method: 'guess',
        format: 'rss',
        title: 'Test RSS',
        description: 'Test feed',
        siteUrl: 'https://feeds.example.com/',
      },
    ]

    expect(result).toEqual(expected)
  })

  describe('platform method', () => {
    it('should drop a page link to a built feed with its query pairs in another order', async () => {
      const content = `
        <link
          href="/plugins/Html5Media/views/shared/mediaelement/mediaelementplayer.css"
          rel="stylesheet"
        >
        <link
          href="/items/browse?output=rss2&amp;tags=maps"
          rel="alternate"
          type="application/rss+xml"
        >
      `
      const value = await discoverFeeds(
        { url: 'https://example.com/items/browse?tags=maps', content },
        {
          methods: ['platform', 'html'],
          fetchFn: createMockFetch({}),
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/items/browse?tags=maps&output=rss2',
          isValid: false,
          method: 'platform',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'rss' },
        },
        {
          url: 'https://example.com/items/browse?tags=maps&output=atom',
          isValid: false,
          method: 'platform',
          hint: { key: 'omeka:filtered-items', label: 'Filtered items', format: 'atom' },
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should discover feeds when platform method specified in array form', async () => {
      const rss = `
        <rss version="2.0">
          <channel>
            <title>Test RSS</title>
            <link>https://github.com/alice</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `
      const mockFetch = createMockFetch({
        'https://github.com/alice.atom': rss,
      })
      const result = await discoverFeeds('https://github.com/alice', {
        methods: ['platform'],
        fetchFn: mockFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://github.com/alice.atom',
          isValid: true,
          method: 'platform',
          hint: { key: 'github:activity', label: 'Activity' },
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://github.com/alice',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should discover feeds when platform method specified as true in object form', async () => {
      const atom = `
        <feed xmlns="http://www.w3.org/2005/Atom">
          <title>Test Atom</title>
          <link rel="alternate" href="https://github.com/owner/repo"/>
          <subtitle>Test feed</subtitle>
        </feed>
      `
      const mockFetch = createMockFetch({
        'https://github.com/owner/repo/releases.atom': atom,
        'https://github.com/owner/repo/commits.atom': atom,
      })
      const result = await discoverFeeds('https://github.com/owner/repo', {
        methods: { platform: true },
        fetchFn: mockFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://github.com/owner/repo/releases.atom',
          isValid: true,
          method: 'platform',
          hint: { key: 'github:releases', label: 'Releases' },
          format: 'atom',
          title: 'Test Atom',
          description: 'Test feed',
          siteUrl: 'https://github.com/owner/repo',
        },
        {
          url: 'https://github.com/owner/repo/commits.atom',
          isValid: true,
          method: 'platform',
          hint: { key: 'github:commits', label: 'Commits' },
          format: 'atom',
          title: 'Test Atom',
          description: 'Test feed',
          siteUrl: 'https://github.com/owner/repo',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should use custom handlers when provided in object form', async () => {
      const rss = `
        <rss version="2.0">
          <channel>
            <title>Custom Feed</title>
            <link>https://custom.example.com</link>
            <description>Custom feed</description>
          </channel>
        </rss>
      `
      const customHandler: PlatformHandler = {
        match: (url) => new URL(url).hostname === 'custom.example.com',
        resolve: () => [{ uri: 'https://custom.example.com/my-feed.xml' }],
      }
      const mockFetch = createMockFetch({
        'https://custom.example.com/my-feed.xml': rss,
      })
      const result = await discoverFeeds('https://custom.example.com/page', {
        methods: { platform: { handlers: [customHandler] } },
        fetchFn: mockFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://custom.example.com/my-feed.xml',
          isValid: true,
          method: 'platform',
          format: 'rss',
          title: 'Custom Feed',
          description: 'Custom feed',
          siteUrl: 'https://custom.example.com',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should combine platform URIs with other method URIs', async () => {
      const rss = `
        <rss version="2.0">
          <channel>
            <title>Test RSS</title>
            <link>https://github.com/alice</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `
      const mockFetch = createMockFetch({
        'https://github.com/alice.atom': rss,
        'https://github.com/feed': rss,
      })
      const result = await discoverFeeds(
        { url: 'https://github.com/alice' },
        {
          methods: { platform: true, guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://github.com/alice.atom',
          isValid: true,
          method: 'platform',
          hint: { key: 'github:activity', label: 'Activity' },
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://github.com/alice',
        },
        {
          url: 'https://github.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://github.com/alice',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should return empty array when platform method not specified', async () => {
      const mockFetch = createMockFetch({})
      const result = await discoverFeeds(
        { url: 'https://github.com/alice' },
        {
          methods: { guess: { uris: [] } },
          fetchFn: mockFetch,
        },
      )

      expect(result).toHaveLength(0)
    })

    it('should return empty array for invalid URLs', async () => {
      const mockFetch = createMockFetch({})
      const result = await discoverFeeds(
        { url: 'not-a-valid-url' },
        {
          methods: ['platform'],
          fetchFn: mockFetch,
        },
      )

      expect(result).toHaveLength(0)
    })

    it('should return empty array when platform discovery throws error', async () => {
      const errorHandler: PlatformHandler = {
        match: () => true,
        resolve: () => {
          throw new Error('Platform discovery failed')
        },
      }
      const mockFetch = createMockFetch({})
      const result = await discoverFeeds('https://example.com', {
        methods: { platform: { handlers: [errorHandler] } },
        fetchFn: mockFetch,
      })

      expect(result).toHaveLength(0)
    })

    it('should pass the hash of a string input to platform handlers', async () => {
      const value = 'https://app.example.com/#!/user/ann'
      const expected = ['https://app.example.com/ann.xml']
      const handler: PlatformHandler = {
        match: () => true,
        resolve: (url) => {
          return [{ uri: `https://app.example.com/${url.split('#!/user/')[1]}.xml` }]
        },
      }
      const fetchFn: FetchFn = (url) => {
        const isFeed = url === 'https://app.example.com/ann.xml'

        return {
          headers: new Headers(),
          body: isFeed ? '<rss version="2.0"><channel><title>Ann</title></channel></rss>' : '',
          url,
          status: 200,
        }
      }
      const results = await discoverFeeds(value, {
        methods: { platform: { handlers: [handler] } },
        fetchFn,
      })

      expect(results.map((result) => result.url)).toEqual(expected)
    })

    it('should pass content to platform handlers', async () => {
      let receivedContent: string | undefined
      const handlerThatUsesContent: PlatformHandler = {
        match: () => true,
        resolve: (_url, { content } = {}) => {
          receivedContent = content

          return [{ uri: 'https://example.com/feed.xml' }]
        },
      }
      const htmlContent = '<html><head></head><body>Test content</body></html>'
      const mockFetch = createMockFetch({
        'https://example.com': htmlContent,
        'https://example.com/feed.xml': '<rss></rss>',
      })
      await discoverFeeds('https://example.com', {
        methods: { platform: { handlers: [handlerThatUsesContent] } },
        fetchFn: mockFetch,
      })

      expect(receivedContent).toBe(htmlContent)
    })

    it('should resolve a Simplecast show through the enrichFn of the platform method', async () => {
      const rss = `
        <rss version="2.0">
          <channel>
            <title>Alice Show</title>
            <link>https://alice.simplecast.com</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `
      const mockFetch = createMockFetch({
        'https://alice.simplecast.com/': '<html></html>',
        'https://api.simplecast.com/sites/search': '{"podcast":{"id":"abc"}}',
        'https://api.simplecast.com/podcasts/abc':
          '{"feed_url":"https://feeds.simplecast.com/Ab1"}',
        'https://feeds.simplecast.com/Ab1': rss,
      })
      const result = await discoverFeeds('https://alice.simplecast.com/', {
        methods: {
          platform: { enrichFn: createEnrichFeedFn({ fetchFn: mockFetch }) },
          html: true,
          headers: true,
          guess: true,
        },
        fetchFn: mockFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://feeds.simplecast.com/Ab1',
          isValid: true,
          method: 'platform',
          hint: { key: 'simplecast:podcast', label: 'Podcast' },
          format: 'rss',
          title: 'Alice Show',
          description: 'Test feed',
          siteUrl: 'https://alice.simplecast.com',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should make no enricher request when enrichFn is not passed', async () => {
      const requestedUrls: Array<string> = []
      const mockFetch = createMockFetch({})
      const recordingFetch: FetchFn = (url, options) => {
        requestedUrls.push(url)

        return mockFetch(url, options)
      }
      const result = await discoverFeeds(
        { url: 'https://alice.simplecast.com/', content: '<html></html>' },
        {
          methods: ['platform'],
          fetchFn: recordingFetch,
        },
      )

      expect(result).toHaveLength(0)
      expect(requestedUrls).toHaveLength(0)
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

      await discoverFeeds(value, {
        methods: { platform: { handlers: [handler] } },
        fetchFn: createMockFetch({}),
        matchUrlFn: (url) => trimUrlValues(normalizeUrl(url, { collapseSlashes: true })),
      })

      expect(receivedUrls).toEqual(expected)
    })

    it('should read the links of a platform page through a custom repairUrlFn', async () => {
      const value = {
        url: 'https://www.example.com/hats/',
        content: `
          <link
            rel="alternate"
            type="application/rss+xml"
            href="feed://www.example.com/rss.php?categoryid=153033&type=rss"
          />
        `,
        headers: new Headers([['set-cookie', 'SHOP_SESSION_TOKEN=0031aa16; Path=/; Secure']]),
      }
      const expected = [
        'https://www.example.com/rss.php?type=rss',
        'https://www.example.com/rss.php?type=atom',
        'https://www.example.com/rss.php?action=popularproducts&type=rss',
        'https://www.example.com/rss.php?action=popularproducts&type=atom',
        'https://www.example.com/rss.php?action=featuredproducts&type=rss',
        'https://www.example.com/rss.php?action=featuredproducts&type=atom',
        'https://www.example.com/rss.php?action=newblogs&type=rss',
        'https://www.example.com/rss.php?action=newblogs&type=atom',
      ]

      const feeds = await discoverFeeds(value, {
        methods: ['platform'],
        fetchFn: createMockFetch({}),
        includeInvalid: true,
        repairUrlFn: (url) => url,
      })
      const feedUrls = feeds.map((feed) => feed.url)

      expect(feedUrls).toEqual(expected)
    })
  })

  describe('html method', () => {
    it('should discover feeds from link rel=alternate elements', async () => {
      const html = `
        <html>
          <head>
            <link rel="alternate" type="application/rss+xml" href="/feed.xml" />
          </head>
          <body>Example blog</body>
        </html>
      `
      const rss = `
        <rss version="2.0">
          <channel>
            <title>Test RSS</title>
            <link>https://example.com</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `
      const mockFetch = createMockFetch({
        'https://example.com': html,
        'https://example.com/feed.xml': rss,
      })
      const result = await discoverFeeds('https://example.com', {
        methods: ['html'],
        fetchFn: mockFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed.xml',
          isValid: true,
          method: 'html',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should discover feeds from link elements typed application/x-atom+xml', async () => {
      const html = `
        <html>
          <head>
            <link
              rel="alternate"
              type="application/x-atom+xml"
              href="/atom.xml"
            />
          </head>
          <body>Example blog</body>
        </html>
      `
      const atom = `
        <feed xmlns="http://www.w3.org/2005/Atom">
          <title>Test Atom</title>
          <id>https://example.com/</id>
        </feed>
      `
      const mockFetch = createMockFetch({
        'https://example.com': html,
        'https://example.com/atom.xml': atom,
      })
      const result = await discoverFeeds('https://example.com', {
        methods: ['html'],
        fetchFn: mockFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/atom.xml',
          isValid: true,
          method: 'html',
          format: 'atom',
          title: 'Test Atom',
        },
      ]

      expect(result).toEqual(expected)
    })
  })

  describe('headers method', () => {
    it('should discover feeds from Link response header', async () => {
      const rss = `
        <rss version="2.0">
          <channel>
            <title>Test RSS</title>
            <link>https://example.com</link>
            <description>Test feed</description>
          </channel>
        </rss>
      `
      const fetchFn: FetchFn = async (url: string) => ({
        headers:
          url === 'https://example.com'
            ? new Headers({
                link: '<https://example.com/feed.xml>; rel="alternate"; type="application/rss+xml"',
              })
            : new Headers(),
        body: url === 'https://example.com/feed.xml' ? rss : '',
        url,
        status: 200,
      })
      const result = await discoverFeeds('https://example.com', {
        methods: ['headers'],
        fetchFn,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed.xml',
          isValid: true,
          method: 'headers',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(result).toEqual(expected)
    })
  })
})

describe('defaultPlatformOptions', () => {
  it('should contain handler that matches GitHub URLs', () => {
    const value = 'https://github.com/owner/repo'
    const hasGithubHandler = defaultPlatformOptions.handlers.some((handler) => handler.match(value))

    expect(hasGithubHandler).toBe(true)
  })

  it('should contain handler that matches YouTube URLs', () => {
    const value = 'https://youtube.com/@channel'
    const hasYoutubeHandler = defaultPlatformOptions.handlers.some((handler) =>
      handler.match(value),
    )

    expect(hasYoutubeHandler).toBe(true)
  })
})
