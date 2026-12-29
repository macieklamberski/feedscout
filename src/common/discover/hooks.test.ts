import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import { discoverBlogrolls } from '../../blogrolls/index.js'
import { discoverFavicons } from '../../favicons/index.js'
import { discoverFeeds } from '../../feeds/index.js'
import { discoverHubs } from '../../hubs/discover/index.js'
import type { DiscoverHubsOptions } from '../../hubs/discover/types.js'
import type {
  DiscoverErrorContext,
  DiscoverMethodsConfig,
  FetchFn,
  MatchUrlFn,
  RepairUrlFn,
  ResolveUrlFn,
} from '../types.js'
import type { PlatformHandler } from '../uris/platform/types.js'

const rss = `
  <rss version="2.0">
    <channel>
      <title>Test RSS</title>
      <link>https://example.com</link>
    </channel>
  </rss>
`

type Answer = { body?: string; url?: string; headers?: Headers }

type RecordingFetch = { fetchFn: FetchFn; fetchedUrls: Array<string> }

// Answers the listed urls and records every request.
const createRecordingFetch = (answers: Record<string, Answer> = {}): RecordingFetch => {
  const fetchedUrls: Array<string> = []
  const fetchFn: FetchFn = (url) => {
    fetchedUrls.push(url)
    const answer = answers[url]

    return {
      url: answer?.url ?? url,
      body: answer?.body ?? '',
      headers: answer?.headers ?? new Headers(),
      status: answer ? 200 : 404,
    }
  }

  return { fetchFn, fetchedUrls }
}

const markRepairedUrlFn: RepairUrlFn = (url) => {
  return url.endsWith('#repaired') ? url : `${url}#repaired`
}

const refuseEveryUrlFn: ResolveUrlFn = () => undefined

// Refuses the pages under one path, so a url built from one would still be accepted.
const refuseAdminUrlFn: ResolveUrlFn = (url, baseUrl) => {
  const resolvedUrl = resolveUrl(url, baseUrl)

  if (resolvedUrl?.startsWith('https://example.com/admin')) {
    return
  }

  return resolvedUrl
}

const refuseHostUrlFn: ResolveUrlFn = (url, baseUrl) => {
  const resolvedUrl = resolveUrl(url, baseUrl)

  if (resolvedUrl?.includes('refused.example.org')) {
    return
  }

  return resolvedUrl
}

describe('discoverFeeds url hooks', () => {
  it('should repair the input and the urls every method finds', async () => {
    const platformHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/platform' }],
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/#repaired': {
        body: '<link rel="alternate" type="application/rss+xml" href="/html">',
        headers: new Headers({
          link: '</headers>; rel="alternate"; type="application/rss+xml"',
        }),
      },
    })
    const expected = [
      'https://example.com/#repaired',
      'https://example.com/platform#repaired',
      'https://example.com/html#repaired',
      'https://example.com/headers#repaired',
      'https://example.com/guess#repaired',
      'https://blog.example.com/guess#repaired',
    ]

    await discoverFeeds('https://example.com/', {
      methods: {
        platform: { handlers: [platformHandler] },
        html: true,
        headers: true,
        guess: { uris: ['/guess'], additionalBaseUrls: ['https://blog.example.com'] },
      },
      fetchFn,
      repairUrlFn: markRepairedUrlFn,
      concurrency: 1,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should keep the match form out of the requests and the results', async () => {
    const markMatchedUrlFn: MatchUrlFn = (url) => `${url}#matched`
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/feed.xml': { body: rss },
    })
    const expected = ['https://example.com/feed.xml', 'https://example.com/guess']
    const value = await discoverFeeds(
      {
        url: 'https://example.com/',
        content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
      },
      {
        methods: { html: true, guess: { uris: ['/guess'] } },
        fetchFn,
        matchUrlFn: markMatchedUrlFn,
        includeInvalid: true,
      },
    )

    expect(fetchedUrls).toEqual(expected)
    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should not request an input url of another scheme and report it', async () => {
    const contexts: Array<DiscoverErrorContext> = []
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected: Array<DiscoverErrorContext> = [
      { phase: 'fetchInput', url: 'file:///etc/passwd' },
    ]
    const value = await discoverFeeds('file:///etc/passwd', {
      fetchFn,
      onError: (_error, context) => {
        contexts.push(context)
      },
    })

    expect(value).toHaveLength(0)
    expect(fetchedUrls).toHaveLength(0)
    expect(contexts).toEqual(expected)
  })

  it('should request an input url with a port and no scheme over https', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com:8080/blog']

    await discoverFeeds('example.com:8080/blog', { methods: ['html'], fetchFn })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should build no url from an input object url resolveUrlFn refuses', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFeeds(
      {
        url: 'https://example.com/admin',
        content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
      },
      { methods: ['platform', 'html', 'guess'], fetchFn, resolveUrlFn: refuseAdminUrlFn },
    )

    expect(fetchedUrls).toHaveLength(0)
  })

  it('should return a feed input object with a file url', async () => {
    const { fetchFn } = createRecordingFetch()
    const value = await discoverFeeds(
      { url: 'file:///Users/alice/feed.xml', content: rss },
      { methods: ['html'], fetchFn },
    )
    const expected = ['file:///Users/alice/feed.xml']

    expect(value.map(({ url }) => url)).toEqual(expected)
  })

  it('should not return a feed input object whose feed scheme url resolveUrlFn refuses', async () => {
    const { fetchFn } = createRecordingFetch()
    const value = await discoverFeeds(
      { url: 'feed://example.com/feed.xml', content: rss },
      { methods: ['html'], fetchFn, resolveUrlFn: () => undefined },
    )

    expect(value).toHaveLength(0)
  })

  it('should not return a feed input object whose url resolveUrlFn refuses', async () => {
    const { fetchFn } = createRecordingFetch()
    const value = await discoverFeeds(
      { url: 'https://refused.example.org/feed.xml', content: rss },
      { methods: ['html'], fetchFn, resolveUrlFn: refuseHostUrlFn },
    )

    expect(value).toHaveLength(0)
  })

  it('should return a redirect target as the server answered it', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://example.com/feed': { body: rss, url: 'https://example.com/own?a=1&amp;b=2' },
    })
    const expected = ['https://example.com/own?a=1&amp;b=2']
    const value = await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      { methods: { guess: { uris: ['/feed'] } }, fetchFn },
    )

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should return a redirect target a resolveUrlFn edits as the server answered it', async () => {
    const stripSessionUrlFn: ResolveUrlFn = (url, baseUrl) => {
      return resolveUrl(url, baseUrl)?.replace('session=1&', '')
    }
    const { fetchFn } = createRecordingFetch({
      'https://example.com/feed': { body: rss, url: 'https://example.com/rss?session=1&id=7' },
    })
    const value = await discoverFeeds('https://example.com/feed', {
      fetchFn,
      resolveUrlFn: stripSessionUrlFn,
    })
    const expected = ['https://example.com/rss?session=1&id=7']

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should not return a redirect target resolveUrlFn refuses', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://example.com/feed': { body: rss, url: 'https://refused.example.org/feed' },
    })
    const value = await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      { methods: { guess: { uris: ['/feed'] } }, fetchFn, resolveUrlFn: refuseHostUrlFn },
    )

    expect(value).toHaveLength(0)
  })

  it('should read no page an input redirects to when resolveUrlFn refuses it', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/': {
        body: '<link rel="alternate" type="application/rss+xml" href="https://example.net/feed">',
        url: 'https://refused.example.org/',
      },
    })
    const expected = ['https://example.com/']

    await discoverFeeds('https://example.com/', {
      methods: ['html'],
      fetchFn,
      resolveUrlFn: refuseHostUrlFn,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should not request a repaired copy of a feed page the server answered with', async () => {
    const pageUrl = 'https://example.com/own?a=1&amp;b=2'
    const platformHandler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
      getFeedHint: (url) => {
        if (url === pageUrl) {
          return { key: 'example:own', label: 'Own' }
        }
      },
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/': { body: '<html></html>', url: pageUrl },
    })
    const expected = ['https://example.com/']

    await discoverFeeds('https://example.com/', {
      methods: { platform: { handlers: [platformHandler] } },
      fetchFn,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should run the handlers on a requested url written without a scheme', async () => {
    const platformHandler: PlatformHandler = {
      match: (url) => url === 'https://example.com/@me',
      resolve: () => [{ uri: 'https://example.com/@me.rss' }],
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com/@me.rss']

    await discoverFeeds(
      { url: 'https://example.com/login', content: '<html></html>' },
      {
        methods: {
          platform: { handlers: [platformHandler], requestedUrl: '//example.com/@me' },
        },
        fetchFn,
      },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should guess on an additional base url with a broken scheme', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com/feed', 'http://blog.example.com/feed']

    await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      {
        methods: {
          guess: { uris: ['/feed'], additionalBaseUrls: ['http//blog.example.com'] },
        },
        fetchFn,
      },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should not request a url a platform handler fetches when resolveUrlFn refuses it', async () => {
    const platformHandler: PlatformHandler = {
      match: () => true,
      resolve: async (_url, { fetchFn } = {}) => {
        await fetchFn?.('https://refused.example.org/api')

        return []
      },
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn,
        resolveUrlFn: refuseHostUrlFn,
      },
    )

    expect(fetchedUrls).toHaveLength(0)
  })

  it('should fail a platform handler request redirected to a url resolveUrlFn refuses', async () => {
    const platformHandler: PlatformHandler = {
      match: () => true,
      resolve: async (_url, { fetchFn } = {}) => {
        const response = await fetchFn?.('https://example.com/api')

        return [{ uri: `https://example.com/${response?.status}` }]
      },
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/api': { url: 'https://refused.example.org/api' },
    })
    const expected = ['https://example.com/api']

    await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn,
        resolveUrlFn: refuseHostUrlFn,
      },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should hand a platform handler the extra fields of the response', async () => {
    let handlerResponse: object | undefined
    const platformHandler: PlatformHandler = {
      match: () => true,
      resolve: async (_url, { fetchFn } = {}) => {
        handlerResponse = await fetchFn?.('https://example.com/api')

        return []
      },
    }
    const { fetchFn } = createRecordingFetch()

    await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn: async (url) => ({ ...(await fetchFn(url)), isCached: true }),
      },
    )

    expect(handlerResponse).toHaveProperty('isCached', true)
  })

  it('should keep the page url the server answered with in a url a handler builds on it', async () => {
    const platformHandler: PlatformHandler = {
      match: () => true,
      resolve: (url) => [{ uri: `${url}feed.xml` }],
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/': { url: 'https://example.com/a&amp;b/' },
    })
    const expected = ['https://example.com/', 'https://example.com/a&amp;b/feed.xml']

    await discoverFeeds('https://example.com/', {
      methods: { platform: { handlers: [platformHandler] } },
      fetchFn,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  const pageUrlMethods: Array<DiscoverMethodsConfig<'guess' | 'html'>> = [
    { html: true },
    { guess: { uris: ['./feed.xml'] } },
  ]

  it.each(pageUrlMethods)(
    'should keep the page url the server answered with in a url %j joins to it',
    async (methods) => {
      const { fetchFn, fetchedUrls } = createRecordingFetch({
        'https://example.com/': {
          url: 'https://example.com/a&amp;b/',
          body: '<link rel="alternate" type="application/rss+xml" href="feed.xml">',
        },
      })
      const expected = ['https://example.com/', 'https://example.com/a&amp;b/feed.xml']

      await discoverFeeds('https://example.com/', { methods, fetchFn })

      expect(fetchedUrls).toEqual(expected)
    },
  )

  const handlerUrls: Array<[string, string]> = [
    ['http//cdn.example.com/f.xml?x=1&amp;y=2', 'http://cdn.example.com/f.xml?x=1&y=2'],
    ['https://cdn.example.com/f.xml?x=1&amp;y=2', 'https://cdn.example.com/f.xml?x=1&y=2'],
    ['f.xml?x=1&amp;y=2', 'https://example.com/a&amp;b/f.xml?x=1&y=2'],
    ['https://example.com/a&amp;b.xml', 'https://example.com/a&amp;b.xml'],
  ]

  it.each(handlerUrls)(
    'should repair only the link in the url %s a handler returns for a server-spelled page',
    async (uri, expected) => {
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri }],
      }
      const { fetchFn, fetchedUrls } = createRecordingFetch({
        'https://example.com/': { url: 'https://example.com/a&amp;b/' },
      })

      await discoverFeeds('https://example.com/', {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn,
      })

      expect(fetchedUrls).toEqual(['https://example.com/', expected])
    },
  )

  it('should keep the page url the server answered with in a request of a handler', async () => {
    const platformHandler: PlatformHandler = {
      match: () => true,
      resolve: async (url, context) => {
        await context?.fetchFn?.(`${url}api.json`)
        await context?.fetchFn?.('http//api.example.com/?x=1&amp;y=2')

        return [{ uri: 'https://example.com/feed.xml' }]
      },
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/': { url: 'https://example.com/a&amp;b/' },
    })
    const expected = [
      'https://example.com/',
      'https://example.com/a&amp;b/api.json',
      'http://api.example.com/?x=1&y=2',
      'https://example.com/feed.xml',
    ]

    await discoverFeeds('https://example.com/', {
      methods: { platform: { handlers: [platformHandler] } },
      fetchFn,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should hand a handler a guess on the page url the server answered with', async () => {
    const readUrls: Array<string> = []
    const platformHandler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
      getFeedHint: (url) => {
        readUrls.push(url)
      },
    }
    const { fetchFn } = createRecordingFetch({
      'https://example.com/': { url: 'https://example.com/a&amp;b/' },
    })
    const expected = 'https://example.com/a&amp;b/feed.xml'

    await discoverFeeds('https://example.com/', {
      methods: { platform: { handlers: [platformHandler] }, guess: { uris: ['./feed.xml'] } },
      fetchFn,
    })

    expect(readUrls).toContain(expected)
  })

  it('should resolve a relative response url against the requested one', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://example.com/feed.xml': { url: '/final.xml', body: rss },
    })
    const value = await discoverFeeds('https://example.com/feed.xml', { fetchFn })
    const expected = ['https://example.com/final.xml']

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should keep two results the server answered with that only a repair makes one', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://example.com/a': { body: rss, url: 'https://example.com/own?a=1&amp;b=2' },
      'https://example.com/b': { body: rss, url: 'https://example.com/own?a=1&b=2' },
    })
    const expected = ['https://example.com/own?a=1&amp;b=2', 'https://example.com/own?a=1&b=2']
    const value = await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      { methods: { guess: { uris: ['/a', '/b'] } }, fetchFn },
    )

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should report every throw of resolveUrlFn on one url', async () => {
    const thrownErrors: Array<unknown> = []
    const reportedErrors: Array<unknown> = []
    const feedUrl = 'https://example.org/feed.xml'
    const { fetchFn } = createRecordingFetch()

    await discoverFeeds(
      {
        url: 'https://example.com/',
        content: `<link rel="alternate" type="application/rss+xml" href="${feedUrl}">`,
      },
      {
        methods: ['html'],
        fetchFn,
        resolveUrlFn: (url, baseUrl) => {
          if (url === feedUrl) {
            const error = new Error('Broken resolveUrlFn')
            thrownErrors.push(error)

            throw error
          }

          return resolveUrl(url, baseUrl)
        },
        onError: (error) => {
          reportedErrors.push(error)
        },
      },
    )

    expect(thrownErrors.length).toBeGreaterThan(1)
    expect(reportedErrors).toEqual(thrownErrors)
  })

  it('should report each of two platform handlers that throw the same message', async () => {
    const contexts: Array<DiscoverErrorContext> = []
    const createThrowingHandler = (): PlatformHandler => ({
      match: () => true,
      resolve: () => {
        throw new Error('Broken handler')
      },
    })
    const { fetchFn } = createRecordingFetch()
    const expected: Array<DiscoverErrorContext> = [
      { phase: 'platformHandler', url: 'https://example.com/' },
      { phase: 'platformHandler', url: 'https://example.com/' },
    ]

    await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      {
        methods: {
          platform: { handlers: [createThrowingHandler(), createThrowingHandler()] },
        },
        fetchFn,
        onError: (_error, context) => {
          contexts.push(context)
        },
      },
    )

    expect(contexts).toEqual(expected)
  })

  it('should read a response without a url under the requested one', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://example.com/feed.xml': { url: '', body: rss },
    })
    const value = await discoverFeeds('https://example.com/feed.xml', { fetchFn })
    const expected = ['https://example.com/feed.xml']

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should request a link the resolveUrlFn of the HTML method allows', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/': {
        body: '<link rel="alternate" type="application/rss+xml" href="https://refused.example.org/feed">',
      },
    })
    const expected = ['https://example.com/', 'https://refused.example.org/feed']

    await discoverFeeds('https://example.com/', {
      methods: { html: { resolveUrlFn: resolveUrl } },
      fetchFn,
      resolveUrlFn: refuseHostUrlFn,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should return a feed on a host only the resolveUrlFn of the HTML method allows', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://refused.example.org/feed': { body: rss },
    })
    const expected = ['https://refused.example.org/feed']
    const value = await discoverFeeds(
      {
        url: 'https://example.com/',
        content:
          '<link rel="alternate" type="application/rss+xml" href="https://refused.example.org/feed">',
      },
      {
        methods: { html: { resolveUrlFn: resolveUrl } },
        fetchFn,
        resolveUrlFn: refuseHostUrlFn,
      },
    )

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should keep the resolveUrlFn of the run when a method sets it to undefined', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFeeds(
      {
        url: 'https://example.com/',
        content:
          '<link rel="alternate" type="application/rss+xml" href="https://refused.example.org/feed">',
      },
      {
        methods: { html: { resolveUrlFn: undefined } },
        fetchFn,
        resolveUrlFn: refuseHostUrlFn,
      },
    )

    expect(fetchedUrls).toHaveLength(0)
  })

  it('should repair before a resolveUrlFn set on one method', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['http://example.org/feed.xml']

    await discoverFeeds(
      {
        url: 'https://example.com/',
        content:
          '<link rel="alternate" type="application/rss+xml" href="http//example.org/feed.xml">',
      },
      { methods: { html: { resolveUrlFn: resolveUrl } }, fetchFn },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should keep the urls a blank matchUrlFn answer names nothing for', async () => {
    const { fetchFn } = createRecordingFetch({
      'https://example.com/a': { body: rss },
      'https://example.com/b': { body: rss },
    })
    const expected = ['https://example.com/a', 'https://example.com/b']
    const value = await discoverFeeds(
      { url: 'https://example.com/', content: '<html></html>' },
      { methods: { guess: { uris: ['/a', '/b'] } }, fetchFn, matchUrlFn: () => '' },
    )

    expect(value.map((result) => result.url)).toEqual(expected)
  })

  it('should return nothing when repairUrlFn answers blank for every url', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const value = await discoverFeeds('https://example.com/', { fetchFn, repairUrlFn: () => ' ' })

    expect(value).toHaveLength(0)
    expect(fetchedUrls).toHaveLength(0)
  })
})

describe('discoverFeeds page links compared with the page url', () => {
  const moveHostUrlFn: ResolveUrlFn = (url, baseUrl) => {
    return resolveUrl(url, baseUrl)?.replace('https://old.example.com/', 'https://example.com/')
  }

  it('should find the root of a page redirected to a host resolveUrlFn rewrites', async () => {
    const stripWwwUrlFn: ResolveUrlFn = (url, baseUrl) => {
      return resolveUrl(url, baseUrl)?.replace('https://www.', 'https://')
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/blog/a-post/': {
        url: 'https://www.example.com/blog/a-post/',
        body: `<a onclick="return powerpress_pinw('https://www.example.com/blog/?powerpress_pinw=12-podcast');">Play</a>`,
      },
    })
    const expected = ['https://example.com/blog/a-post/', 'https://example.com/blog/feed/podcast/']

    await discoverFeeds('https://example.com/blog/a-post/', {
      methods: ['platform'],
      fetchFn,
      resolveUrlFn: stripWwwUrlFn,
    })

    expect(fetchedUrls).toEqual(expected)
  })

  // The path of a page, a link on it under the host resolveUrlFn moves, and a feed of the site.
  const movedPages: Array<[string, string, string]> = [
    [
      '/blog/a-post/',
      '<img src="https://old.example.com/blog/media/posts/12/cover.jpg">',
      'https://example.com/blog/feed.xml',
    ],
    [
      '/solrsearch/index/search/searchtype/collection/id/16217',
      '<script src="https://old.example.com/layouts/opus4/js/frontdoorutil.js"></script>',
      'https://example.com/rss/index/index/searchtype/collection/id/16217',
    ],
    [
      '/news',
      '<img src="https://old.example.com/sites/g/files/knoqqb12345/files/logo.png">',
      'https://example.com/rss/news-releases.xml',
    ],
    [
      '/',
      '<link rel="alternate" href="https://old.example.com/api/status/summary.json">',
      'https://example.com/feed/rss',
    ],
    [
      '/blog/',
      '<link rel="stylesheet" href="https://old.example.com/blog/usr/themes/default/style.css">',
      'https://example.com/blog/feed/',
    ],
  ]

  it.each(movedPages)(
    'should recognize the page %s by the link %s on a host resolveUrlFn moves',
    async (path, body, expected) => {
      const { fetchFn, fetchedUrls } = createRecordingFetch({
        [`https://example.com${path}`]: { url: `https://old.example.com${path}`, body },
      })

      await discoverFeeds(`https://example.com${path}`, {
        methods: ['platform'],
        fetchFn,
        resolveUrlFn: moveHostUrlFn,
      })

      expect(fetchedUrls).toContain(expected)
    },
  )

  it('should give a handler the page url a server answered with unrepaired', async () => {
    const readUrls: Array<string | undefined> = []
    const platformHandler: PlatformHandler = {
      match: (_url, context) => {
        readUrls.push(context?.readLink?.pageUrl)

        return false
      },
      resolve: () => [],
    }
    const { fetchFn } = createRecordingFetch({
      'https://example.com/': { url: 'https://example.com/a&amp;b/', body: '<html></html>' },
    })

    await discoverFeeds('https://example.com/', {
      methods: { platform: { handlers: [platformHandler] } },
      fetchFn,
    })

    expect(readUrls).toContain('https://example.com/a&amp;b/')
  })

  it('should ask a handler again about a declined page with its url unrepaired', async () => {
    const readUrls: Array<string | undefined> = []
    // Takes every url alone and declines the page once it reads the content.
    const platformHandler: PlatformHandler = {
      match: (_url, context) => {
        if (!context?.content) {
          return true
        }

        readUrls.push(context.readLink?.pageUrl)

        return false
      },
      resolve: () => [],
    }
    const { fetchFn } = createRecordingFetch({
      'https://example.com/': { url: 'https://example.com/a&amp;b/', body: '<html></html>' },
    })
    const expected = ['https://example.com/a&amp;b/', 'https://example.com/a&amp;b/']

    await discoverFeeds('https://example.com/', {
      methods: { platform: { handlers: [platformHandler] } },
      fetchFn,
    })

    expect(readUrls).toEqual(expected)
  })
})

describe('discoverFeeds links tested against its lists', () => {
  it('should find an anchor whose feed path ends with an entity encoded twice', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com/blog/rss.xml']

    await discoverFeeds(
      { url: 'https://example.com/', content: '<a href="/blog/rss.xml&amp;nbsp;">Follow</a>' },
      { methods: ['html'], fetchFn },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should not request a media file when matchUrlFn answers a key with no scheme', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com/feed']

    await discoverFeeds(
      {
        url: 'https://example.com/',
        content: '<a href="/episode.mp3">RSS episode</a><a href="/feed">RSS</a>',
      },
      {
        methods: ['html'],
        fetchFn,
        matchUrlFn: (url) => url.replace('https://', ''),
      },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should not request a media file matchUrlFn reads out of a wrapper', async () => {
    const unwrapUrlFn: MatchUrlFn = (url) => {
      return new URL(url).searchParams.get('to') ?? url
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFeeds(
      {
        url: 'https://example.com/',
        content: '<a href="https://example.org/go?to=https://example.com/1.mp3">RSS episode</a>',
      },
      {
        methods: { html: { anchorIgnoredUris: [] } },
        fetchFn,
        matchUrlFn: unwrapUrlFn,
      },
    )

    expect(fetchedUrls).toHaveLength(0)
  })
})

describe('discoverers with a resolveUrlFn that refuses the input', () => {
  type RefusingOptions = { fetchFn: FetchFn; resolveUrlFn: ResolveUrlFn }
  type Discoverer = (input: string, options: RefusingOptions) => Promise<Array<unknown>>

  const discoverers: Record<string, Discoverer> = {
    discoverFeeds,
    discoverFavicons,
    discoverBlogrolls,
    discoverHubs,
  }

  it.each(Object.keys(discoverers))('should request nothing in %s', async (name) => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverers[name]('https://example.com/', { fetchFn, resolveUrlFn: refuseEveryUrlFn })

    expect(fetchedUrls).toHaveLength(0)
  })
})

describe('discoverFavicons url hooks', () => {
  it('should not request the site page of a feed when resolveUrlFn refuses it', async () => {
    const refuseSiteUrlFn: ResolveUrlFn = (url, baseUrl) => {
      const resolvedUrl = resolveUrl(url, baseUrl)

      if (resolvedUrl === 'https://example.com') {
        return
      }

      return resolvedUrl
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFavicons(
      { url: 'https://example.com/feed.xml', content: rss },
      { methods: ['html'], fetchFn, resolveUrlFn: refuseSiteUrlFn },
    )

    expect(fetchedUrls).toHaveLength(0)
  })

  const refusedFeedLinks: Array<string> = ['', '<link>/site</link>']

  it.each(refusedFeedLinks)(
    'should request no site page of a refused feed url with the site link "%s"',
    async (link) => {
      const { fetchFn, fetchedUrls } = createRecordingFetch()

      await discoverFavicons(
        {
          url: 'https://example.com/admin/feed.xml',
          content: `<rss version="2.0"><channel><title>Test</title>${link}</channel></rss>`,
        },
        { methods: ['html'], fetchFn, resolveUrlFn: refuseAdminUrlFn },
      )

      expect(fetchedUrls).toHaveLength(0)
    },
  )

  it('should request an absolute site link of a feed whose url resolveUrlFn refuses', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com/']

    await discoverFavicons(
      { url: 'https://example.com/admin/feed.xml', content: rss },
      { methods: ['html'], fetchFn, resolveUrlFn: refuseAdminUrlFn },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  const platformSiteFeeds: Array<[string, string]> = [
    ['https://gist.github.com/alice.atom', 'https://github.blog'],
    ['https://lobste.rs/~alice/stories.rss', 'https://lobste.rs/'],
  ]

  it.each(platformSiteFeeds)(
    'should not request the site of the platform for the refused feed %s that links %s',
    async (url, siteUrl) => {
      const refuseFeedUrlFn: ResolveUrlFn = (link, baseUrl) => {
        const resolvedUrl = resolveUrl(link, baseUrl)

        return resolvedUrl === url ? undefined : resolvedUrl
      }
      const { fetchFn, fetchedUrls } = createRecordingFetch()

      await discoverFavicons(
        {
          url,
          content: `<rss version="2.0"><channel><title>Test</title><link>${siteUrl}</link></channel></rss>`,
        },
        { methods: ['html'], fetchFn, resolveUrlFn: refuseFeedUrlFn },
      )

      expect(fetchedUrls).toHaveLength(0)
    },
  )

  it('should hand resolveUrlFn no empty base for the site link of a refused feed', async () => {
    const refuseAdminByParseFn: ResolveUrlFn = (url, baseUrl) => {
      const parsedUrl = new URL(url, baseUrl)

      return parsedUrl.pathname.startsWith('/admin') ? undefined : parsedUrl.href
    }
    const contexts: Array<DiscoverErrorContext> = []
    const { fetchFn } = createRecordingFetch()

    await discoverFavicons(
      { url: 'https://example.com/admin/feed.xml', content: rss },
      {
        methods: ['html'],
        fetchFn,
        resolveUrlFn: refuseAdminByParseFn,
        onError: (_error, context) => {
          contexts.push(context)
        },
      },
    )

    const expected: Array<DiscoverErrorContext> = [
      { phase: 'fetchInput', url: 'https://example.com/admin/feed.xml' },
    ]

    expect(contexts).toEqual(expected)
  })

  it('should request no relative icon of a feed whose url resolveUrlFn refuses', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFavicons(
      {
        url: 'https://example.com/admin/feed.xml',
        content: `
          <feed xmlns="http://www.w3.org/2005/Atom">
            <title>Test</title>
            <icon>/icon.png</icon>
          </feed>
        `,
      },
      { methods: ['feed'], fetchFn, resolveUrlFn: refuseAdminUrlFn },
    )

    expect(fetchedUrls).toHaveLength(0)
  })

  it('should read an icon of a favicon enricher through the given repairUrlFn', async () => {
    const iconUrl = 'https://cdn.example.com/icon.png?a=1&amp;b=2'
    const requestedUrls: Array<string> = []

    await discoverFavicons(
      { url: 'https://bsky.app/profile/bsky.app', content: '<html></html>' },
      {
        methods: ['platform'],
        fetchFn: (url) => {
          requestedUrls.push(url)

          return {
            url,
            body: JSON.stringify({ avatar: iconUrl }),
            headers: new Headers(),
            status: 200,
          }
        },
        repairUrlFn: (url) => url,
      },
    )

    expect(requestedUrls).toContain(iconUrl)
  })

  it('should request the site page of a feed under its xml:base', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.org/blog/home']

    await discoverFavicons(
      {
        url: 'https://example.com/feed',
        content: `
          <feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://example.org/blog/">
            <title>Test</title>
            <link href="home"/>
          </feed>
        `,
      },
      { methods: ['html'], fetchFn },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should request the icon of a feed under its xml:base', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFavicons(
      {
        url: 'https://example.com/feed',
        content: `
          <feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://example.org/blog/">
            <title>Test</title>
            <icon>icon.png</icon>
          </feed>
        `,
      },
      { methods: ['feed'], fetchFn },
    )

    expect(fetchedUrls).toContain('https://example.org/blog/icon.png')
  })

  it('should keep the feed url the server answered with in an icon under a relative xml:base', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/feed': {
        url: 'https://example.com/a&amp;b/feed',
        body: `
          <feed xmlns="http://www.w3.org/2005/Atom" xml:base="blog/">
            <title>Test</title>
            <icon>icon.png</icon>
          </feed>
        `,
      },
    })

    await discoverFavicons('https://example.com/feed', { methods: ['feed'], fetchFn })

    expect(fetchedUrls).toContain('https://example.com/a&amp;b/blog/icon.png')
  })

  it('should keep the url an API answered with in an icon joined to it', async () => {
    const requestedUrls: Array<string> = []

    await discoverFavicons(
      { url: 'https://bsky.app/profile/bsky.app', content: '<html></html>' },
      {
        methods: ['platform'],
        fetchFn: (url) => {
          requestedUrls.push(url)
          const isLookup = url.startsWith('https://public.api.bsky.app/xrpc/')

          return {
            url: isLookup ? 'https://public.api.bsky.app/a&amp;b/profile' : url,
            body: isLookup ? '{"avatar":"icon.png?x=1&amp;y=2"}' : '',
            headers: new Headers(),
            status: 200,
          }
        },
      },
    )

    expect(requestedUrls).toContain('https://public.api.bsky.app/a&amp;b/icon.png?x=1&y=2')
  })

  it('should keep the feed url the server answered with in the site page', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch({
      'https://example.com/feed': {
        url: 'https://example.com/a&amp;b/feed',
        body: '<rss version="2.0"><channel><title>Test</title><link>site/</link></channel></rss>',
      },
    })
    const expected = ['https://example.com/feed', 'https://example.com/a&amp;b/site/']

    await discoverFavicons('https://example.com/feed', { methods: ['html'], fetchFn })

    expect(fetchedUrls).toEqual(expected)
  })

  it('should hand a handler the site page as the server spelled the feed url', async () => {
    const readUrls: Array<string> = []
    const platformHandler: PlatformHandler = {
      match: (url) => {
        readUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const { fetchFn } = createRecordingFetch({
      'https://example.com/feed': {
        url: 'https://example.com/a&amp;b/feed',
        body: '<rss version="2.0"><channel><title>Test</title><link>site/</link></channel></rss>',
      },
      'https://example.com/a&amp;b/site/': { url: 'https://example.com/login' },
    })

    await discoverFavicons('https://example.com/feed', {
      methods: { platform: { handlers: [platformHandler] } },
      fetchFn,
    })

    expect(readUrls).toContain('https://example.com/a&amp;b/site/')
  })

  it('should request the origin when matchUrlFn gives the site link as the feed url', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.com']

    await discoverFavicons(
      {
        url: 'https://example.com/feed?utm_source=mail',
        content: rss.replace('https://example.com', 'https://example.com/feed'),
      },
      { methods: ['html'], fetchFn, matchUrlFn: (url) => url.split('?')[0] ?? url },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should repair the url a custom resolveSiteUrlFn answers', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()
    const expected = ['https://example.org/?a=1&b=2']

    await discoverFavicons(
      { url: 'https://example.com/', content: '<html></html>' },
      {
        methods: ['html'],
        fetchFn,
        resolveSiteUrlFn: () => 'https://example.org/?a=1&amp;b=2',
      },
    )

    expect(fetchedUrls).toEqual(expected)
  })

  it('should read an icon of a favicon enricher through the hooks of the Platform method', async () => {
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFavicons(
      { url: 'https://bsky.app/profile/bsky.app', content: '<html></html>' },
      { methods: { platform: { resolveUrlFn: refuseEveryUrlFn } }, fetchFn },
    )

    expect(fetchedUrls).toHaveLength(0)
  })

  it('should not request an API url of a favicon enricher when resolveUrlFn refuses it', async () => {
    const refuseApiUrlFn: ResolveUrlFn = (url, baseUrl) => {
      const resolvedUrl = resolveUrl(url, baseUrl)

      if (resolvedUrl?.includes('public.api.bsky.app')) {
        return
      }

      return resolvedUrl
    }
    const { fetchFn, fetchedUrls } = createRecordingFetch()

    await discoverFavicons(
      { url: 'https://bsky.app/profile/bsky.app', content: '<html></html>' },
      { methods: ['platform'], fetchFn, resolveUrlFn: refuseApiUrlFn },
    )

    expect(fetchedUrls).toHaveLength(0)
  })
})

describe('discoverHubs url hooks', () => {
  it('should repair the hub and the topic', async () => {
    const value = {
      url: 'https://example.com/',
      content: '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="/feed">',
    }
    const expected = [
      {
        hub: 'https://hub.example.com/#repaired',
        topic: 'https://example.com/feed#repaired',
      },
    ]

    expect(await discoverHubs(value, { repairUrlFn: markRepairedUrlFn })).toEqual(expected)
  })

  it('should resolve no relative hub against a page url resolveUrlFn refuses', async () => {
    const value = await discoverHubs(
      {
        url: 'https://example.com/admin/',
        headers: new Headers({ link: '</header-hub>; rel="hub"' }),
        content: `
          <link rel="hub" href="/hub">
          <link rel="hub" href="https://hub.example.com/">
        `,
      },
      { resolveUrlFn: refuseAdminUrlFn },
    )
    const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/admin/' }]

    expect(value).toEqual(expected)
  })

  it('should resolve a hub against the <base href> of a page url resolveUrlFn refuses', async () => {
    const value = await discoverHubs(
      {
        url: 'https://example.com/admin/',
        content: '<base href="https://example.org/"><link rel="hub" href="/hub">',
      },
      { resolveUrlFn: refuseAdminUrlFn },
    )
    const expected = [{ hub: 'https://example.org/hub', topic: 'https://example.com/admin/' }]

    expect(value).toEqual(expected)
  })

  const hubOptions: Array<DiscoverHubsOptions> = [
    { methods: ['headers'] },
    { methods: ['feed'] },
    { methods: ['html'] },
    { methods: ['headers', 'feed', 'html'] },
  ]

  it.each(hubOptions)(
    'should keep the page url the server answered with in the hub and the topic of %j',
    async (options) => {
      const { fetchFn } = createRecordingFetch({
        'https://example.com/': {
          url: 'https://example.com/a&amp;b/',
          headers: new Headers({ link: '<hub>; rel="hub", <self>; rel="self"' }),
          body: `
            <feed xmlns="http://www.w3.org/2005/Atom">
              <title>Test</title>
              <link rel="hub" href="hub"/>
              <link rel="self" href="self"/>
            </feed>
          `,
        },
      })
      const value = await discoverHubs('https://example.com/', { ...options, fetchFn })
      const expected = [
        { hub: 'https://example.com/a&amp;b/hub', topic: 'https://example.com/a&amp;b/self' },
      ]

      expect(value).toEqual(expected)
    },
  )

  const feedHubOptions: Array<DiscoverHubsOptions> = [
    { methods: ['feed'] },
    { methods: ['html'] },
    { methods: ['feed', 'html'] },
  ]

  it.each(feedHubOptions)(
    'should resolve the hub and the topic against the xml:base of the feed for %j',
    async (options) => {
      const value = {
        url: 'https://example.com/feed',
        content: `
          <feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://example.org/blog/">
            <title>Test</title>
            <link rel="hub" href="hub"/>
            <link rel="self" href="self"/>
          </feed>
        `,
      }
      const expected = [
        { hub: 'https://example.org/blog/hub', topic: 'https://example.org/blog/self' },
      ]

      expect(await discoverHubs(value, options)).toEqual(expected)
    },
  )

  it('should repair the xml:base of the feed', async () => {
    const value = {
      url: 'https://example.com/feed',
      content: `
        <feed xmlns="http://www.w3.org/2005/Atom" xml:base="http//example.org/blog/">
          <title>Test</title>
          <link rel="hub" href="hub"/>
        </feed>
      `,
    }
    const expected = [{ hub: 'http://example.org/blog/hub', topic: 'https://example.com/feed' }]

    expect(await discoverHubs(value)).toEqual(expected)
  })

  it('should resolve the hub against the feed url when its xml:base is a mailto link', async () => {
    const value = {
      url: 'https://example.com/feed',
      content: `
        <feed xmlns="http://www.w3.org/2005/Atom" xml:base="mailto:alice@example.com">
          <title>Test</title>
          <link rel="hub" href="hub"/>
        </feed>
      `,
    }
    const expected = [{ hub: 'https://example.com/hub', topic: 'https://example.com/feed' }]

    expect(await discoverHubs(value)).toEqual(expected)
  })

  it('should keep two topics that only a repair makes one', async () => {
    const value = await discoverHubs('https://example.com/', {
      fetchFn: () => ({
        url: 'https://example.com/own?a=1&amp;b=2',
        headers: new Headers({ link: '<https://hub.example.com/>; rel="hub"' }),
        body: `
          <link rel="hub" href="https://hub.example.com/">
          <link rel="self" href="https://example.com/own?a=1&amp;b=2">
        `,
        status: 200,
      }),
    })
    const expected = [
      { hub: 'https://hub.example.com/', topic: 'https://example.com/own?a=1&amp;b=2' },
      { hub: 'https://hub.example.com/', topic: 'https://example.com/own?a=1&b=2' },
    ]

    expect(value).toEqual(expected)
  })

  it('should return no hub when the self link of the page is a mailto link', async () => {
    const value = await discoverHubs({
      url: 'https://example.com/',
      content: `
        <link rel="hub" href="https://hub.example.com/">
        <link rel="self" href="mailto:alice@example.com">
      `,
    })

    expect(value).toHaveLength(0)
  })

  it('should keep both hubs when matchUrlFn answers blank', async () => {
    const value = await discoverHubs(
      {
        url: 'https://example.com/',
        content: `
          <link rel="hub" href="https://hub.example.com/">
          <link rel="hub" href="https://hub.example.org/">
        `,
      },
      { matchUrlFn: () => '' },
    )

    expect(value).toHaveLength(2)
  })
})
