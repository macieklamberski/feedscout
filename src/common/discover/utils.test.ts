import { afterEach, describe, expect, it, spyOn } from 'bun:test'
import { parseFeed } from 'feedsmith'
import { type MaybePromise, parseUrl, resolveUrl } from 'trousse'
import locales from '../../locales.json' with { type: 'json' }
import type {
  DiscoverErrorContext,
  DiscoverMethodsConfig,
  DiscoverMethodsConfigDefaults,
  FetchFn,
  FetchFnOptions,
  MatchUrlFn,
  ResolveUrlFn,
} from '../types.js'
import { composeDiscoverHooks, defaultFetchFn, defaultResolveSiteUrlFn } from './defaults.js'
import {
  attempt,
  getFeedSiteUrl,
  normalizeInput,
  normalizeMethodsConfig,
  normalizeUriEntry,
  omitReadPages,
  reportError,
} from './utils.js'

describe('defaultFetchFn', () => {
  type MockResponse = Pick<Response, 'headers' | 'text' | 'url' | 'status'>

  type MockFetchImplementation = (url: string, options?: RequestInit) => MaybePromise<MockResponse>

  const createFetchMock = (implementation: MockFetchImplementation): typeof fetch => {
    const fetchMock = async (input: URL | RequestInfo, init?: RequestInit) => {
      // biome-ignore lint/plugin: A mock response stands in for the parts of Response the fetch reads.
      return (await implementation(input.toString(), init)) as Response
    }

    // biome-ignore lint/plugin: Bun types fetch with a preconnect method a plain function lacks.
    return fetchMock as typeof fetch
  }

  const createMockResponse = (partial: Partial<MockResponse>): MockResponse => {
    return {
      headers: partial.headers ?? new Headers(),
      text: partial.text ?? (async () => ''),
      url: partial.url ?? '',
      status: partial.status ?? 200,
    }
  }

  const fetchSpy = spyOn(globalThis, 'fetch')

  afterEach(() => fetchSpy.mockReset())

  it('should call native fetch with correct URL', async () => {
    fetchSpy.mockImplementation(
      createFetchMock((url: string) => {
        return createMockResponse({
          url,
          text: async () => 'response body',
        })
      }),
    )
    const expected = {
      headers: expect.any(Headers),
      body: 'response body',
      url: 'https://example.com/feed.xml',
      status: 200,
      redirects: [],
    }

    expect(await defaultFetchFn('https://example.com/feed.xml')).toEqual(expected)
  })

  it('should default to GET method when not specified', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/feed.xml')

    expect(capturedOptions?.method).toBe('GET')
  })

  it('should use specified method from options', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/feed.xml', { method: 'HEAD' })

    expect(capturedOptions?.method).toBe('HEAD')
  })

  it('should pass headers to fetch', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/feed.xml', {
      headers: { 'X-Custom': 'value' },
    })

    expect(new Headers(capturedOptions?.headers).get('x-custom')).toBe('value')
  })

  it('should send an HTML accept header when the caller sets none', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/discussions/1')

    expect(new Headers(capturedOptions?.headers).get('accept')).toStartWith('text/html')
  })

  it('should send the accept header of the caller', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/discussions/1', {
      headers: { Accept: 'text/html' },
    })

    expect(new Headers(capturedOptions?.headers).get('accept')).toBe('text/html')
  })

  it('should send the lowercase accept header of the caller', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/discussions/1', {
      headers: { accept: 'application/json' },
    })

    expect(new Headers(capturedOptions?.headers).get('accept')).toBe('application/json')
  })

  it('should pass POST method and body to fetch', async () => {
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://api.example.com/resolve', {
      method: 'POST',
      body: '{"method":"resolve"}',
    })

    expect(capturedOptions).toMatchObject({
      method: 'POST',
      body: '{"method":"resolve"}',
    })
  })

  it('should return response with correct structure', async () => {
    fetchSpy.mockImplementation(
      createFetchMock(() => {
        return createMockResponse({
          headers: new Headers({ 'content-type': 'application/rss+xml' }),
          text: async () => 'feed content',
          url: 'https://example.com/feed.xml',
          status: 200,
        })
      }),
    )
    const result = await defaultFetchFn('https://example.com/feed.xml')
    const expected = {
      headers: expect.any(Headers),
      body: 'feed content',
      url: 'https://example.com/feed.xml',
      status: 200,
      redirects: [],
    }

    expect(result).toEqual(expected)
    expect(result.headers.get('content-type')).toBe('application/rss+xml')
  })

  it('should preserve response URL for redirect handling', async () => {
    fetchSpy.mockImplementation(
      createFetchMock(() => {
        return createMockResponse({
          url: 'https://redirect.example.com/feed.xml',
        })
      }),
    )
    const expected = {
      headers: expect.any(Headers),
      body: '',
      url: 'https://redirect.example.com/feed.xml',
      status: 200,
      redirects: [],
    }

    expect(await defaultFetchFn('https://example.com/feed.xml')).toEqual(expected)
  })

  it('should convert response body to text', async () => {
    fetchSpy.mockImplementation(
      createFetchMock(() => {
        return createMockResponse({
          text: async () => '<rss>feed content</rss>',
        })
      }),
    )
    const expected = {
      headers: expect.any(Headers),
      body: '<rss>feed content</rss>',
      url: '',
      status: 200,
      redirects: [],
    }

    expect(await defaultFetchFn('https://example.com/feed.xml')).toEqual(expected)
  })

  it('should pass through status', async () => {
    fetchSpy.mockImplementation(
      createFetchMock(() => {
        return createMockResponse({
          status: 404,
        })
      }),
    )
    const expected = {
      headers: expect.any(Headers),
      body: '',
      url: '',
      status: 404,
      redirects: [],
    }

    expect(await defaultFetchFn('https://example.com/feed.xml')).toEqual(expected)
  })

  it('should list every redirect it followed', async () => {
    fetchSpy.mockImplementation(
      createFetchMock((url: string) => {
        if (url === 'https://example.com/feed') {
          return createMockResponse({
            url,
            headers: new Headers({ location: '/feed.xml' }),
            status: 302,
          })
        }

        return createMockResponse({ url, text: async () => 'feed content' })
      }),
    )
    const expected = {
      headers: expect.any(Headers),
      body: 'feed content',
      url: 'https://example.com/feed.xml',
      status: 200,
      redirects: [{ url: 'https://example.com/feed', status: 302 }],
    }

    expect(await defaultFetchFn('https://example.com/feed')).toEqual(expected)
  })

  it('should give up after 30 seconds', async () => {
    const { signal } = new AbortController()
    const timeoutSpy = spyOn(AbortSignal, 'timeout').mockReturnValue(signal)
    let capturedOptions: RequestInit | undefined
    fetchSpy.mockImplementation(
      createFetchMock((_url: string, options?: RequestInit) => {
        capturedOptions = options
        return createMockResponse({})
      }),
    )

    await defaultFetchFn('https://example.com/feed.xml')

    expect(timeoutSpy).toHaveBeenCalledWith(30_000)
    expect(capturedOptions?.signal).toBe(signal)

    timeoutSpy.mockRestore()
  })
})

describe('normalizeInput', () => {
  const hooks = composeDiscoverHooks({})
  const fetchFn: FetchFn = (url) => {
    return Promise.resolve({
      headers: new Headers({ 'content-type': 'text/html' }),
      body: '<html>content</html>',
      url,
      status: 200,
    })
  }

  it('should fetch and normalize string input', async () => {
    const expected = {
      url: 'https://example.com',
      content: '<html>content</html>',
      headers: expect.any(Headers),
      status: 200,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput('https://example.com', fetchFn, hooks)).toEqual(expected)
  })

  it('should preserve redirected URL from fetch response', async () => {
    const redirectFetchFn: FetchFn = () => {
      return Promise.resolve({
        headers: new Headers(),
        body: '<html>content</html>',
        url: 'https://example.com/redirected',
        status: 200,
      })
    }
    const expected = {
      url: 'https://example.com/redirected',
      content: '<html>content</html>',
      headers: expect.any(Headers),
      status: 200,
      keptUrl: 'https://example.com/redirected',
    }

    expect(await normalizeInput('https://example.com', redirectFetchFn, hooks)).toEqual(expected)
  })

  it('should fetch the page with an HTML accept header', async () => {
    let receivedOptions: FetchFnOptions | undefined
    const recordingFetchFn: FetchFn = (url, options) => {
      receivedOptions = options

      return fetchFn(url)
    }

    await normalizeInput('https://example.com', recordingFetchFn, hooks)

    expect(new Headers(receivedOptions?.headers).get('accept')).toStartWith('text/html')
  })

  it('should fetch a retired platform host at its main URL', async () => {
    const receivedUrls: Array<string> = []
    const recordingFetchFn: FetchFn = (url) => {
      receivedUrls.push(url)

      return fetchFn(url)
    }
    const expected = ['https://alice.simplecast.com/']

    await normalizeInput('https://alice.simplecast.fm/', recordingFetchFn, hooks)

    expect(receivedUrls).toEqual(expected)
  })

  it('should not fetch the main URL of a retired platform host when resolveUrlFn refuses it', async () => {
    const refuseMainUrlFn: ResolveUrlFn = (url, baseUrl) => {
      const resolvedUrl = resolveUrl(url, baseUrl)

      if (resolvedUrl === 'https://alice.simplecast.com/') {
        return
      }

      return resolvedUrl
    }
    const refusingHooks = composeDiscoverHooks({ resolveUrlFn: refuseMainUrlFn })
    const value = await normalizeInput('https://alice.simplecast.fm/', fetchFn, refusingHooks)

    expect(value).toBeUndefined()
  })

  const platformFeedUrls = [
    'https://gist.github.com/discover.atom',
    'https://www.postype.com/@example/rss',
    'https://www.reddit.com/r/programming/search.rss?q=rust&restrict_sr=on',
    'https://b.hatena.ne.jp/q/rss?mode=rss',
    'https://goodreads.com/review/list_rss/1',
    'https://old.reddit.com/r/programming/.rss',
  ]

  it.each(platformFeedUrls)('should fetch the platform feed %s as it is', async (value) => {
    const receivedUrls: Array<string> = []
    const recordingFetchFn: FetchFn = (url) => {
      receivedUrls.push(url)

      return fetchFn(url)
    }
    const expected = [value]

    await normalizeInput(value, recordingFetchFn, hooks)

    expect(receivedUrls).toEqual(expected)
  })

  it('should fetch a feed:// URL over https', async () => {
    const receivedUrls: Array<string> = []
    const recordingFetchFn: FetchFn = (url) => {
      receivedUrls.push(url)

      return fetchFn(url)
    }
    const expected = ['https://example.com/rss.xml']

    await normalizeInput('feed://example.com/rss.xml', recordingFetchFn, hooks)

    expect(receivedUrls).toEqual(expected)
  })

  it('should fetch the URL a feed: scheme wraps', async () => {
    const receivedUrls: Array<string> = []
    const recordingFetchFn: FetchFn = (url) => {
      receivedUrls.push(url)

      return fetchFn(url)
    }
    const expected = ['http://example.com/rss.xml']

    await normalizeInput('feed:http://example.com/rss.xml', recordingFetchFn, hooks)

    expect(receivedUrls).toEqual(expected)
  })

  it('should fetch a podcast scheme URL over https', async () => {
    const receivedUrls: Array<string> = []
    const recordingFetchFn: FetchFn = (url) => {
      receivedUrls.push(url)

      return fetchFn(url)
    }
    const expected = ['https://example.com/podcast.xml']

    await normalizeInput('itpc://example.com/podcast.xml', recordingFetchFn, hooks)

    expect(receivedUrls).toEqual(expected)
  })

  it('should return the https URL when a feed:// URL fails to fetch', async () => {
    const failingFetchFn: FetchFn = () => {
      return Promise.reject(new Error('Network error'))
    }
    const expected = { url: 'https://example.com/rss.xml' }

    expect(await normalizeInput('feed://example.com/rss.xml', failingFetchFn, hooks)).toEqual(
      expected,
    )
  })

  it('should handle ReadableStream body by returning undefined content', async () => {
    const streamFetchFn: FetchFn = (url) => {
      return Promise.resolve({
        headers: new Headers(),
        body: new ReadableStream(),
        url,
        status: 200,
      })
    }
    const expected = {
      url: 'https://example.com',
      headers: expect.any(Headers),
      status: 200,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput('https://example.com', streamFetchFn, hooks)).toEqual(expected)
  })

  it('should preserve headers from fetch response', async () => {
    const headers = new Headers({ 'content-type': 'text/html', link: '</feed>; rel="alternate"' })
    const headersFetchFn: FetchFn = (url) => {
      return Promise.resolve({
        headers,
        body: '<html></html>',
        url,
        status: 200,
      })
    }
    const expected = {
      url: 'https://example.com',
      content: '<html></html>',
      headers,
      status: 200,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput('https://example.com', headersFetchFn, hooks)).toEqual(expected)
  })

  it('should return object input under the url a fetch reports', async () => {
    const value = {
      url: 'https://example.com',
      content: '<html>existing content</html>',
      headers: new Headers({ 'content-type': 'text/html' }),
    }
    const expected = {
      url: 'https://example.com/',
      content: '<html>existing content</html>',
      headers: new Headers({ 'content-type': 'text/html' }),
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(expected)
  })

  it('should return object input with only url', async () => {
    const value = {
      url: 'https://example.com',
    }
    const expected = {
      url: 'https://example.com/',
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(expected)
  })

  it('should return object input with url and content', async () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const expected = {
      url: 'https://example.com/',
      content: '<html></html>',
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(expected)
  })

  it('should return an object input with a refused url as it is', async () => {
    const value = {
      url: 'file:///Users/alice/feed.xml',
      content: '<rss></rss>',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(value)
  })

  it('should return nothing for null, which reports typeof object', async () => {
    expect(await normalizeInput(null as never, fetchFn, hooks)).toBeUndefined()
  })

  it('should return nothing for an array, which reports typeof object', async () => {
    expect(await normalizeInput([] as never, fetchFn, hooks)).toBeUndefined()
  })

  it('should return object input with url and headers', async () => {
    const headers = new Headers()
    const value = {
      url: 'https://example.com',
      headers,
    }
    const expected = {
      url: 'https://example.com/',
      headers,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(expected)
  })

  it('should return object input with all fields', async () => {
    const headers = new Headers({ 'content-type': 'text/html' })
    const value = {
      url: 'https://example.com',
      content: '<html>full content</html>',
      headers,
    }
    const expected = {
      url: 'https://example.com/',
      content: '<html>full content</html>',
      headers,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(expected)
  })

  it('should handle empty string content from fetch', async () => {
    const emptyFetchFn: FetchFn = (url) => {
      return Promise.resolve({
        headers: new Headers(),
        body: '',
        url,
        status: 200,
      })
    }
    const expected = {
      url: 'https://example.com',
      content: '',
      headers: expect.any(Headers),
      status: 200,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput('https://example.com', emptyFetchFn, hooks)).toEqual(expected)
  })

  it('should not call fetchFn when object input provided', async () => {
    let fetchCalled = false
    const trackingFetchFn: FetchFn = (url) => {
      fetchCalled = true
      return Promise.resolve({
        headers: new Headers(),
        body: '<html></html>',
        url,
        status: 200,
      })
    }
    const value = {
      url: 'https://example.com',
      content: '<html>existing</html>',
    }

    await normalizeInput(value, trackingFetchFn, hooks)

    expect(fetchCalled).toBe(false)
  })

  it('should handle fetch response with different status codes', async () => {
    const statusFetchFn: FetchFn = (url) => {
      return Promise.resolve({
        headers: new Headers(),
        body: '<html>content</html>',
        url,
        status: 301,
      })
    }
    const expected = {
      url: 'https://example.com',
      content: '<html>content</html>',
      headers: expect.any(Headers),
      status: 301,
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput('https://example.com', statusFetchFn, hooks)).toEqual(expected)
  })

  it('should return url-only object when fetchFn throws for string input', async () => {
    const throwingFetchFn: FetchFn = () => {
      throw new Error('Network error')
    }
    const expected = { url: 'https://example.com' }

    expect(await normalizeInput('https://example.com', throwingFetchFn, hooks)).toEqual(expected)
  })
})

describe('normalizeMethodsConfig', () => {
  const feedMimeTypes = [
    'application/rss+xml',
    'text/rss+xml',
    'application/x-rss+xml',
    'application/rss',
    'application/atom+xml',
    'text/atom+xml',
    'application/feed+json',
    'application/json',
    'application/rdf+xml',
    'text/rdf+xml',
    'application/atom',
    'application/xml',
    'text/xml',
  ]
  const feedUrisComprehensive = [
    '/feed',
    '/rss',
    '/atom.xml',
    '/feed.xml',
    '/rss.xml',
    '/index.xml',
    '/feed/',
    '/index.atom',
    '/index.rss',
    '/feed.json',
    '/atom',
    '/feed.rss',
    '/feed.atom',
    '/feed.rss.xml',
    '/feed.atom.xml',
    '/index.rss.xml',
    '/index.atom.xml',
    '/?feed=rss',
    '/?feed=rss2',
    '/?feed=atom',
    '/?format=rss',
    '/?format=atom',
    '/?rss=1',
    '/?atom=1',
    '/.rss',
    '/f.json',
    '/f.rss',
    '/json',
    '/.feed',
    '/comments/feed',
    '/feeds/posts/default',
  ]
  const feedUrisBalanced = [
    '/feed',
    '/rss',
    '/atom.xml',
    '/feed.xml',
    '/rss.xml',
    '/index.xml',
    '/feed/',
    '/index.atom',
    '/index.rss',
    '/feed.json',
  ]
  const ignoredUris = ['wp-json/oembed/', 'wp-json/wp/']
  const anchorLabels = ['rss', 'feed', 'atom', 'subscribe', 'syndicate', 'json feed']
  const linkSelectors = [{ rel: 'alternate', types: feedMimeTypes }, { rel: 'feed' }]
  const extractUrls = (): Array<string> => []
  const defaults: DiscoverMethodsConfigDefaults = {
    platform: {
      handlers: [],
    },
    feed: {
      extractUrls,
    },
    html: {
      linkSelectors,
      anchorUris: feedUrisComprehensive,
      anchorIgnoredUris: ignoredUris,
      anchorLabels,
    },
    headers: {
      linkSelectors,
    },
    guess: {
      uris: feedUrisBalanced,
    },
  }
  const expectedHtmlOptions = {
    baseUrl: 'https://example.com',
    linkSelectors,
    anchorUris: feedUrisComprehensive,
    anchorIgnoredUris: ignoredUris,
    anchorLabels,
  }
  const expectedHeadersOptions = {
    baseUrl: 'https://example.com',
    linkSelectors,
  }
  const expectedGuessOptions = {
    baseUrl: 'https://example.com',
    uris: feedUrisBalanced,
  }

  it('should normalize array with single method to config with defaults', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const expected = {
      html: {
        html: '<html></html>',
        options: expectedHtmlOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['html'], defaults)).toEqual(expected)
  })

  it('should normalize array with multiple methods to config with defaults', () => {
    const headers = new Headers()
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
      headers,
    }
    const methods: DiscoverMethodsConfig = ['html', 'headers', 'guess']
    const expected = {
      html: {
        html: '<html></html>',
        options: expectedHtmlOptions,
      },
      headers: {
        headers,
        options: expectedHeadersOptions,
      },
      guess: {
        options: {
          ...expectedGuessOptions,
          content: '<html></html>',
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should normalize object with true values to config with defaults', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const expected = {
      html: {
        html: '<html></html>',
        options: expectedHtmlOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, { html: true }, defaults)).toEqual(expected)
  })

  it('should normalize object with custom options and merge with defaults', () => {
    const value = {
      url: 'https://example.com',
    }
    const methods: DiscoverMethodsConfig = { guess: { uris: ['/custom-feed'] } }
    const expected = {
      guess: {
        options: {
          ...expectedGuessOptions,
          uris: ['/custom-feed'],
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should normalize mixed object with true and custom options', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const methods: DiscoverMethodsConfig = { html: true, guess: { uris: ['/custom'] } }
    const expected = {
      html: {
        html: '<html></html>',
        options: expectedHtmlOptions,
      },
      guess: {
        options: {
          ...expectedGuessOptions,
          uris: ['/custom'],
          content: '<html></html>',
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should override default options with custom options', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const methods: DiscoverMethodsConfig = { html: { anchorLabels: ['custom-label'] } }
    const expected = {
      html: {
        html: '<html></html>',
        options: {
          ...expectedHtmlOptions,
          anchorLabels: ['custom-label'],
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should handle empty array', () => {
    const value = {
      url: 'https://example.com',
    }
    const expected = {}

    expect(normalizeMethodsConfig(value, undefined, [], defaults)).toEqual(expected)
  })

  it('should handle empty object', () => {
    const value = {
      url: 'https://example.com',
    }
    const expected = {}

    expect(normalizeMethodsConfig(value, undefined, {}, defaults)).toEqual(expected)
  })

  it('should include baseUrl from input in all method configs', () => {
    const headers = new Headers()
    const value = {
      url: 'https://blog.example.com',
      content: '<html></html>',
      headers,
    }
    const methods: DiscoverMethodsConfig = ['html', 'headers', 'guess']
    const expected = {
      html: {
        html: '<html></html>',
        options: {
          ...expectedHtmlOptions,
          baseUrl: 'https://blog.example.com',
        },
      },
      headers: {
        headers,
        options: {
          ...expectedHeadersOptions,
          baseUrl: 'https://blog.example.com',
        },
      },
      guess: {
        options: {
          ...expectedGuessOptions,
          content: '<html></html>',
          baseUrl: 'https://blog.example.com',
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should pass headers object to headers method config', () => {
    const headers = new Headers({ 'content-type': 'text/html' })
    const value = {
      url: 'https://example.com',
      headers,
    }
    const expected = {
      headers: {
        headers,
        options: expectedHeadersOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['headers'], defaults)).toEqual(expected)
  })

  it('should pass html content to html method config', () => {
    const htmlContent =
      '<html><head><link rel="alternate" type="application/rss+xml" href="/feed.xml" /></head></html>'
    const value = {
      url: 'https://example.com',
      content: htmlContent,
    }
    const expected = {
      html: {
        html: htmlContent,
        options: expectedHtmlOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['html'], defaults)).toEqual(expected)
  })

  it('should preserve custom options when merging with defaults', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const methods: DiscoverMethodsConfig = {
      html: {
        anchorLabels: ['custom1', 'custom2'],
        anchorUris: ['/custom-feed'],
      },
    }
    const expected = {
      html: {
        html: '<html></html>',
        options: {
          ...expectedHtmlOptions,
          anchorUris: ['/custom-feed'],
          anchorLabels: ['custom1', 'custom2'],
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should handle all three methods with object format', () => {
    const headers = new Headers()
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
      headers,
    }
    const methods: DiscoverMethodsConfig = { html: true, headers: true, guess: true }
    const expected = {
      html: {
        html: '<html></html>',
        options: expectedHtmlOptions,
      },
      headers: {
        headers,
        options: expectedHeadersOptions,
      },
      guess: {
        options: {
          ...expectedGuessOptions,
          content: '<html></html>',
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should keep the requestedUrl of the platform options when none is given', () => {
    const value = {
      url: 'https://example.com/login',
    }
    const methods: DiscoverMethodsConfig = {
      platform: {
        requestedUrl: 'https://example.com/popular',
      },
    }
    const expected = {
      platform: {
        options: {
          baseUrl: 'https://example.com/login',
          requestedUrl: 'https://example.com/popular',
          handlers: [],
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should replace the requestedUrl of the platform options with the given one', () => {
    const value = {
      url: 'https://example.com/login',
    }
    const methods: DiscoverMethodsConfig = {
      platform: {
        requestedUrl: 'https://example.com/other',
      },
    }
    const expected = {
      platform: {
        options: {
          baseUrl: 'https://example.com/login',
          requestedUrl: 'https://example.com/popular',
          handlers: [],
        },
      },
    }
    const result = normalizeMethodsConfig(
      value,
      undefined,
      methods,
      defaults,
      false,
      'https://example.com/popular',
    )

    expect(result).toEqual(expected)
  })

  it('should throw error when platform method requested without url', () => {
    const value = {
      url: '',
      content: '<html></html>',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, ['platform'], defaults)

    expect(throwing).toThrow(locales.errors.platformMethodRequiresUrl)
  })

  it('should normalize feed method with defaults', () => {
    const value = {
      url: 'https://example.com',
      content: '<feed>content</feed>',
    }
    const expected = {
      feed: {
        content: '<feed>content</feed>',
        options: {
          extractUrls,
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['feed'], defaults)).toEqual(expected)
  })

  it('should normalize feed method with custom extractUrls', () => {
    const customExtractUrls = () => ['https://example.com/icon.png']
    const value = {
      url: 'https://example.com',
      content: '<feed>content</feed>',
    }
    const methods: DiscoverMethodsConfig = { feed: { extractUrls: customExtractUrls } }
    const expected = {
      feed: {
        content: '<feed>content</feed>',
        options: {
          extractUrls: customExtractUrls,
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should throw error when feed method requested without content', () => {
    const value = {
      url: 'https://example.com',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, ['feed'], defaults)

    expect(throwing).toThrow(locales.errors.feedMethodRequiresContent)
  })

  it('should throw error when feed method in object format without content', () => {
    const value = {
      url: 'https://example.com',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, { feed: true }, defaults)

    expect(throwing).toThrow(locales.errors.feedMethodRequiresContent)
  })

  it('should skip methods without content or headers when the input fetch failed', () => {
    const value = normalizeMethodsConfig(
      { url: 'https://example.com' },
      undefined,
      ['feed', 'html', 'headers', 'guess'],
      defaults,
      true,
    )

    expect(Object.keys(value)).toEqual(['guess'])
  })

  it('should take html content from the site input when the input fetch failed', () => {
    const value = normalizeMethodsConfig(
      { url: 'https://example.com/feed.xml' },
      { url: 'https://example.com/', content: '<html></html>', headers: new Headers() },
      ['html'],
      defaults,
      true,
    )

    expect(value.html?.html).toBe('<html></html>')
  })

  it('should throw error when html method requested without content', () => {
    const value = {
      url: 'https://example.com',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, ['html'], defaults)

    expect(throwing).toThrow(locales.errors.htmlMethodRequiresContent)
  })

  it('should throw error when headers method requested without headers', () => {
    const value = {
      url: 'https://example.com',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, ['headers'], defaults)

    expect(throwing).toThrow(locales.errors.headersMethodRequiresHeaders)
  })

  it('should throw error when guess method requested without url', () => {
    const value = {
      url: '',
      content: '<html></html>',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, ['guess'], defaults)

    expect(throwing).toThrow(locales.errors.guessMethodRequiresUrl)
  })

  it('should throw error when platform method in object format without url', () => {
    const value = {
      url: '',
      content: '<html></html>',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, { platform: true }, defaults)

    expect(throwing).toThrow(locales.errors.platformMethodRequiresUrl)
  })

  it('should throw error when html method in object format without content', () => {
    const value = {
      url: 'https://example.com',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, { html: true }, defaults)

    expect(throwing).toThrow(locales.errors.htmlMethodRequiresContent)
  })

  it('should throw error when headers method in object format without headers', () => {
    const value = {
      url: 'https://example.com',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, { headers: true }, defaults)

    expect(throwing).toThrow(locales.errors.headersMethodRequiresHeaders)
  })

  it('should throw error when guess method in object format without url', () => {
    const value = {
      url: '',
    }
    const throwing = () => normalizeMethodsConfig(value, undefined, { guess: true }, defaults)

    expect(throwing).toThrow(locales.errors.guessMethodRequiresUrl)
  })

  it('should return complete headers config with all default values', () => {
    const headers = new Headers()
    const value = {
      url: 'https://example.com',
      headers,
    }
    const expected = {
      headers: {
        headers,
        options: expectedHeadersOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['headers'], defaults)).toEqual(expected)
  })

  it('should return complete guess config with all default values', () => {
    const value = {
      url: 'https://example.com',
    }
    const expected = {
      guess: {
        options: expectedGuessOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['guess'], defaults)).toEqual(expected)
  })

  it('should keep all defaults when overriding html anchorUris', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const methods: DiscoverMethodsConfig = { html: { anchorUris: ['/custom-feed'] } }
    const expected = {
      html: {
        html: '<html></html>',
        options: {
          ...expectedHtmlOptions,
          anchorUris: ['/custom-feed'],
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should keep all defaults when overriding html anchorIgnoredUris', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const methods: DiscoverMethodsConfig = { html: { anchorIgnoredUris: ['custom-ignore'] } }
    const expected = {
      html: {
        html: '<html></html>',
        options: {
          ...expectedHtmlOptions,
          anchorIgnoredUris: ['custom-ignore'],
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should keep all defaults when overriding html linkSelectors', () => {
    const value = {
      url: 'https://example.com',
      content: '<html></html>',
    }
    const customSelectors = [{ rel: 'custom', types: ['custom/mime'] }]
    const methods: DiscoverMethodsConfig = { html: { linkSelectors: customSelectors } }
    const expected = {
      html: {
        html: '<html></html>',
        options: {
          ...expectedHtmlOptions,
          linkSelectors: customSelectors,
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should keep all defaults when overriding headers linkSelectors', () => {
    const headers = new Headers()
    const value = {
      url: 'https://example.com',
      headers,
    }
    const customSelectors = [{ rel: 'custom', types: ['custom/mime'] }]
    const methods: DiscoverMethodsConfig = { headers: { linkSelectors: customSelectors } }
    const expected = {
      headers: {
        headers,
        options: {
          ...expectedHeadersOptions,
          linkSelectors: customSelectors,
        },
      },
    }

    expect(normalizeMethodsConfig(value, undefined, methods, defaults)).toEqual(expected)
  })

  it('should handle empty string content for html method', () => {
    const value = {
      url: 'https://example.com',
      content: '',
    }
    const expected = {
      html: {
        html: '',
        options: expectedHtmlOptions,
      },
    }

    expect(normalizeMethodsConfig(value, undefined, ['html'], defaults)).toEqual(expected)
  })

  it('should handle undefined url as falsy', () => {
    const value = {
      content: '<html></html>',
    }
    // @ts-expect-error: This is for testing purposes.
    const throwing = () => normalizeMethodsConfig(value, undefined, ['guess'], defaults)

    expect(throwing).toThrow(locales.errors.guessMethodRequiresUrl)
  })

  it.todo('should omit method entry when defaults lack that method', () => {
    // Request a method (e.g. ['html']) with a defaults object that has no html entry.
    // Expected: the returned config omits the method instead of throwing.
  })

  describe('siteInput', () => {
    const siteDefaults: DiscoverMethodsConfigDefaults = {
      feed: { extractUrls: () => [] },
      html: {
        linkSelectors: [{ rel: 'icon' }],
        anchorUris: [],
        anchorIgnoredUris: [],
        anchorLabels: [],
      },
      headers: { linkSelectors: [{ rel: 'icon' }] },
      guess: { uris: ['/favicon.ico'] },
    }

    it('should use siteInput for html, headers, and guess methods', () => {
      const siteHeaders = new Headers({ 'content-type': 'text/html' })
      const value = {
        url: 'https://example.com/feed.xml',
        content: '<rss>feed content</rss>',
        headers: new Headers({ 'content-type': 'application/rss+xml' }),
      }
      const siteValue = {
        url: 'https://example.com',
        content: '<html><link rel="icon" href="/favicon.ico"></html>',
        headers: siteHeaders,
      }
      const methods: DiscoverMethodsConfig = ['html', 'headers', 'guess']
      const expected = {
        html: {
          html: '<html><link rel="icon" href="/favicon.ico"></html>',
          options: {
            baseUrl: 'https://example.com',
            linkSelectors: [{ rel: 'icon' }],
            anchorUris: [],
            anchorIgnoredUris: [],
            anchorLabels: [],
          },
        },
        headers: {
          headers: siteHeaders,
          options: {
            baseUrl: 'https://example.com',
            linkSelectors: [{ rel: 'icon' }],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/favicon.ico'],
            content: '<html><link rel="icon" href="/favicon.ico"></html>',
          },
        },
      }

      expect(normalizeMethodsConfig(value, siteValue, methods, siteDefaults)).toEqual(expected)
    })

    it('should use original input for feed method when siteInput provided', () => {
      const value = {
        url: 'https://example.com/feed.xml',
        content: '<rss>feed content</rss>',
        headers: new Headers(),
      }
      const siteValue = {
        url: 'https://example.com',
        content: '<html>site content</html>',
        headers: new Headers(),
      }
      const expected = {
        feed: {
          content: '<rss>feed content</rss>',
          options: {
            extractUrls: expect.any(Function),
          },
        },
      }

      expect(normalizeMethodsConfig(value, siteValue, ['feed'], siteDefaults)).toEqual(expected)
    })

    it('should fall back to sourceInput when siteInput is undefined', () => {
      const value = {
        url: 'https://example.com',
        content: '<html>content</html>',
        headers: new Headers(),
      }
      const methods: DiscoverMethodsConfig = ['html', 'guess']
      const expected = {
        html: {
          html: '<html>content</html>',
          options: {
            baseUrl: 'https://example.com',
            linkSelectors: [{ rel: 'icon' }],
            anchorUris: [],
            anchorIgnoredUris: [],
            anchorLabels: [],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/favicon.ico'],
            content: '<html>content</html>',
          },
        },
      }

      expect(normalizeMethodsConfig(value, undefined, methods, siteDefaults)).toEqual(expected)
    })
  })
})

describe('getFeedSiteUrl', () => {
  it('should return site URL from RSS feed with channel link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0"><channel><link>https://example.com</link></channel></rss>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from RSS feed with atom:link alternate', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><atom:link rel="alternate" href="https://example.com"/></channel></rss>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from RSS feed with atom:link without rel', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><atom:link href="https://example.com"/></channel></rss>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should prefer atom:link alternate over channel link in RSS', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><link>https://fallback.example.com</link><atom:link rel="alternate" href="https://preferred.example.com"/></channel></rss>',
    )
    const expected = 'https://preferred.example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from Atom feed with link without rel', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link href="https://example.com"/></feed>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from Atom feed with alternate link in another case', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="Alternate" href="https://example.com"/></feed>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return site URL from Atom feed with alternate link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="alternate" href="https://example.com"/></feed>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return undefined from Atom feed without alternate link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="self" href="https://example.com/feed.xml"/></feed>',
    )

    expect(getFeedSiteUrl(value)).toBeUndefined()
  })

  it('should return site URL from JSON Feed with home_page_url', () => {
    const value = parseFeed(
      JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Example',
        home_page_url: 'https://example.com',
        items: [],
      }),
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })

  it('should return undefined from JSON Feed without home_page_url', () => {
    const value = parseFeed(
      JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Example',
        items: [],
      }),
    )

    expect(getFeedSiteUrl(value)).toBeUndefined()
  })

  it('should return undefined from RSS feed without link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rss version="2.0"><channel><title>Example</title></channel></rss>',
    )

    expect(getFeedSiteUrl(value)).toBeUndefined()
  })

  it('should return site URL from RDF feed with channel link', () => {
    const value = parseFeed(
      '<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/"><channel><title>Example</title><link>https://example.com</link></channel></rdf:RDF>',
    )
    const expected = 'https://example.com'

    expect(getFeedSiteUrl(value)).toBe(expected)
  })
})

describe('composeDiscoverHooks', () => {
  const resolveUrlFn: ResolveUrlFn = composeDiscoverHooks({}).resolveUrl

  it('should decode an HTML entity in the URL', () => {
    const value = '/feed?format=rss&amp;lang=en'
    const baseUrl = 'https://example.com'
    const expected = 'https://example.com/feed?format=rss&lang=en'

    expect(resolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should convert a feed protocol to https', () => {
    const value = 'feed://example.com/rss.xml'
    const baseUrl = 'https://example.com'
    const expected = 'https://example.com/rss.xml'

    expect(resolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should repair a malformed http protocol', () => {
    const value = 'htp://example.com/feed.xml'
    const baseUrl = 'https://example.com'
    const expected = 'http://example.com/feed.xml'

    expect(resolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should drop a URL of another scheme', () => {
    const value = 'javascript:void(0)'
    const baseUrl = 'https://example.com'

    expect(resolveUrlFn(value, baseUrl)).toBeUndefined()
  })

  it('should drop a relative URL a custom resolveUrlFn returns', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      resolveUrlFn: (url) => url,
    }).resolveUrl
    const value = '/feed.xml'
    const baseUrl = 'https://example.com'

    expect(customResolveUrlFn(value, baseUrl)).toBeUndefined()
  })

  it('should repair with the default repairUrlFn before a custom resolveUrlFn', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      resolveUrlFn: (url, baseUrl) => parseUrl(url, baseUrl)?.href,
    }).resolveUrl
    const value = '/feed?format=rss&amp;lang=en'
    const baseUrl = 'https://example.com'
    const expected = 'https://example.com/feed?format=rss&lang=en'

    expect(customResolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should repair before a custom resolveUrlFn when a repairUrlFn is given', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      repairUrlFn: (url) => url.replaceAll('&amp;', '&'),
      resolveUrlFn: (url, baseUrl) => parseUrl(url, baseUrl)?.href,
    }).resolveUrl
    const value = '/feed?format=rss&amp;lang=en'
    const baseUrl = 'https://example.com'
    const expected = 'https://example.com/feed?format=rss&lang=en'

    expect(customResolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should run a custom repairUrlFn before the default resolveUrlFn', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      repairUrlFn: (url) => url,
    }).resolveUrl
    const value = 'feed://example.com/rss.xml'
    const baseUrl = 'https://example.com'

    expect(customResolveUrlFn(value, baseUrl)).toBeUndefined()
  })

  it('should resolve the URL as it arrived when repairUrlFn throws', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      repairUrlFn: () => {
        throw new Error('Repair URL error')
      },
    }).resolveUrl
    const value = '/feed.xml'
    const baseUrl = 'https://example.com'
    const expected = 'https://example.com/feed.xml'

    expect(customResolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should report a repairUrlFn throw to onError with the URL', () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Repair URL error')
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      repairUrlFn: () => {
        throw error
      },
      onError: (error, context) => {
        reported.push([error, context])
      },
    }).resolveUrl
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [error, { phase: 'resolveUrlFn', url: '/feed.xml' }],
    ]

    customResolveUrlFn('/feed.xml', 'https://example.com')

    expect(reported).toEqual(expected)
  })

  it('should keep an absolute repaired URL when resolveUrlFn throws', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      repairUrlFn: (url) => url.replace('htp://', 'http://'),
      resolveUrlFn: () => {
        throw new Error('Resolve URL error')
      },
    }).resolveUrl
    const value = 'htp://example.com/feed.xml'
    const baseUrl = 'https://example.com'
    const expected = 'http://example.com/feed.xml'

    expect(customResolveUrlFn(value, baseUrl)).toBe(expected)
  })

  it('should drop a relative repaired URL when resolveUrlFn throws', () => {
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      resolveUrlFn: () => {
        throw new Error('Resolve URL error')
      },
    }).resolveUrl
    const value = '/feed.xml'
    const baseUrl = 'https://example.com'

    expect(customResolveUrlFn(value, baseUrl)).toBeUndefined()
  })

  it('should report a resolveUrlFn throw to onError with the URL', () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Resolve URL error')
    const customResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      resolveUrlFn: () => {
        throw error
      },
      onError: (error, context) => {
        reported.push([error, context])
      },
    }).resolveUrl
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [error, { phase: 'resolveUrlFn', url: '/feed.xml' }],
    ]

    customResolveUrlFn('/feed.xml', 'https://example.com')

    expect(reported).toEqual(expected)
  })

  it('should report a promise from resolveUrlFn to onError and drop the URL', () => {
    const contexts: Array<DiscoverErrorContext> = []
    const errors: Array<unknown> = []
    // @ts-expect-error: This is for testing purposes.
    const asyncResolveUrlFn: ResolveUrlFn = () => {
      return Promise.resolve('https://example.com/feed.xml')
    }
    const resolveUrlFn: ResolveUrlFn = composeDiscoverHooks({
      resolveUrlFn: asyncResolveUrlFn,
      onError: (error, context) => {
        errors.push(error)
        contexts.push(context)
      },
    }).resolveUrl
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'resolveUrlFn', url: '/feed.xml' },
    ]

    expect(resolveUrlFn('/feed.xml', 'https://example.com')).toBeUndefined()
    expect(contexts).toEqual(expectedContexts)
    expect(errors[0]).toBeInstanceOf(TypeError)
  })

  it('should report a promise from matchUrlFn to onError and keep the URL', () => {
    const contexts: Array<DiscoverErrorContext> = []
    // @ts-expect-error: This is for testing purposes.
    const asyncMatchUrlFn: MatchUrlFn = () => {
      return Promise.resolve('https://example.com/')
    }
    const matchUrl: MatchUrlFn = composeDiscoverHooks({
      matchUrlFn: asyncMatchUrlFn,
      onError: (_error, context) => {
        contexts.push(context)
      },
    }).matchUrl
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'platformHandler', url: 'https://example.com/page' },
    ]

    expect(matchUrl('https://example.com/page')).toBe('https://example.com/page')
    expect(contexts).toEqual(expectedContexts)
  })

  it('should read nothing for a link that repairs to blank', () => {
    const value = '&#32;'
    const baseUrl = 'https://example.com/page'

    expect(resolveUrlFn(value, baseUrl)).toBeUndefined()
  })

  it('should report nothing for a malformed link the default resolve refuses', () => {
    const reported: Array<unknown> = []
    const { resolveUrl } = composeDiscoverHooks({
      onError: (error) => {
        reported.push(error)
      },
    })

    resolveUrl('http://[malformed', 'https://example.com/page')

    expect(reported).toHaveLength(0)
  })

  it('should not repair a URL the server answered with', () => {
    const { resolveUrl } = composeDiscoverHooks({}).unrepaired
    const value = 'https://example.com/feed?a=1&amp;b=2'
    const expected = 'https://example.com/feed?a=1&amp;b=2'

    expect<string | undefined>(resolveUrl(value)).toBe(expected)
  })
})

describe('defaultResolveSiteUrlFn', () => {
  const resolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
    return parseUrl(url, baseUrl)?.href
  }

  it('should return site URL from RSS feed with channel link', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>https://example.com</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should return site URL from Atom feed with alternate link', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" href="https://example.com"/>
        </feed>
      `,
    }
    const expected = 'https://example.com/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should return site URL from JSON Feed with home_page_url', () => {
    const value = {
      url: 'https://example.com/feed.json',
      content: JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Example',
        home_page_url: 'https://example.com',
        items: [],
      }),
    }
    const expected = 'https://example.com/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should fall back to origin when feed has no site URL', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <title>Test</title>
        </feed>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should return undefined when resolved URL equals input URL', () => {
    const value = {
      url: 'https://example.com',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>https://example.com</link>
          </channel>
        </rss>
      `,
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should return undefined when the input URL cannot be parsed', () => {
    const value = {
      url: 'not-a-url',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>https://example.com/blog</link>
          </channel>
        </rss>
      `,
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should fall back to origin when the site link is malformed', () => {
    const value = {
      url: 'https://example.com/blog/feed.xml',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>http://[malformed</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrl)).toBe(expected)
  })

  it('should return undefined for content that passes detection and does not parse', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: '<rss version="2.0"><channel><title>Unclosed</channel></rss>',
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrl)).toBeUndefined()
  })

  it('should return undefined for malformed JSON content', () => {
    const value = {
      url: 'https://example.com/feed.json',
      content: '{ "version": "https://jsonfeed.org/version/1.1", ',
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should return undefined for JSON content that is not a feed', () => {
    const value = {
      url: 'https://example.com/data.json',
      content: '{ "name": "Example" }',
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should return undefined for non-feed content', () => {
    const value = {
      url: 'https://example.com',
      content: '<html><head></head><body></body></html>',
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should return undefined for empty content', () => {
    const value = {
      url: 'https://example.com',
      content: '',
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should return undefined for undefined content', () => {
    const value = {
      url: 'https://example.com',
    }

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBeUndefined()
  })

  it('should return site URL from RSS feed with atom:link alternate', () => {
    const value = {
      url: 'https://cdn.example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
          <channel>
            <atom:link rel="alternate" href="https://example.com"/>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should resolve relative site URL from RSS feed against feed URL', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>/log/</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com/log/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should resolve relative site URL from Atom feed against feed URL', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" href="/blog"/>
        </feed>
      `,
    }
    const expected = 'https://example.com/blog'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should resolve relative site URL from JSON Feed against feed URL', () => {
    const value = {
      url: 'https://example.com/feed.json',
      content: JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Example',
        home_page_url: '/site/',
        items: [],
      }),
    }
    const expected = 'https://example.com/site/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should strip fragment from resolved Atom feed site URL', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" href="https://example.com/#section"/>
        </feed>
      `,
    }
    const expected = 'https://example.com/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should fall back to origin when Atom feed alternate link is fragment-only', () => {
    const value = {
      url: 'https://example.com/path/feed/atom/',
      content: `
        <?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" href="#respond"/>
        </feed>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should fall back to origin when RSS channel link is fragment-only', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>#section</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should strip fragment from resolved RSS feed site URL', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <rss version="2.0">
          <channel>
            <link>https://example.com/blog#section</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com/blog'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should fall back to origin when site URL resolves to feed URL', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" href="https://example.com/feed.xml"/>
        </feed>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  const gistFeedPages: Array<[string, string]> = [
    ['https://gist.github.com/discover.atom', 'https://gist.github.com/discover'],
    ['https://gist.github.com/defunkt.atom', 'https://gist.github.com/defunkt'],
    ['https://gist.github.com/defunkt.atom/', 'https://gist.github.com/defunkt'],
    ['https://gist.github.com/defunkt/starred.atom', 'https://gist.github.com/defunkt/starred'],
    ['https://gist.github.com/defunkt/forked.atom', 'https://gist.github.com/defunkt/forks'],
    ['https://gist.github.com/defunkt/public.atom', 'https://gist.github.com/defunkt'],
  ]

  it.each(gistFeedPages)(
    'should return the Gist page of %s, which links the GitHub blog',
    (url, expected) => {
      const value = {
        url,
        content: `
          <?xml version="1.0" encoding="UTF-8"?>
          <feed xmlns="http://www.w3.org/2005/Atom">
            <link rel="alternate" type="text/html" href="https://github.blog"/>
          </feed>
        `,
      }

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
    },
  )

  it('should keep the GitHub blog as the site of a feed from another platform', () => {
    const value = {
      url: 'https://feeds.feedburner.com/github',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" type="text/html" href="https://github.blog"/>
        </feed>
      `,
    }
    const expected = 'https://github.blog/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  const frontPageFeeds: Array<[string, string, string]> = [
    [
      'https://backend.deviantart.com/rss.xml?type=deviation&q=by:yuumei+sort:time+meta:all',
      'https://www.deviantart.com/',
      'https://www.deviantart.com/yuumei',
    ],
    [
      'https://backend.deviantart.com/rss.xml?type=deviation&q=favby:yuumei',
      'https://www.deviantart.com/',
      'https://www.deviantart.com/yuumei/favourites',
    ],
    [
      'https://backend.deviantart.com/rss.xml?type=deviation&q=favby:yuumei/1195411',
      'https://www.deviantart.com',
      'https://www.deviantart.com/yuumei/favourites',
    ],
    [
      'https://backend.deviantart.com/rss.xml?q=gallery:yuumei+sort:time',
      'https://www.deviantart.com',
      'https://www.deviantart.com/yuumei',
    ],
    ['https://lobste.rs/~pushcx/stories.rss', 'https://lobste.rs/', 'https://lobste.rs/~pushcx'],
    [
      'https://backend.deviantart.com/rss.xml?type=deviation&q=tag:landscape',
      'https://www.deviantart.com',
      'https://www.deviantart.com/tag/landscape',
    ],
    [
      'https://lobste.rs/domains/github.com.rss',
      'https://lobste.rs/',
      'https://lobste.rs/domains/github.com',
    ],
    [
      'https://sourceforge.net/p/lzmautils/news/feed.rss',
      'http://www.sourceforge.net',
      'https://sourceforge.net/p/lzmautils/news',
    ],
    [
      'https://sourceforge.net/projects/filezilla/rss',
      'https://sourceforge.net/',
      'https://sourceforge.net/projects/filezilla',
    ],
  ]

  it.each(frontPageFeeds)(
    'should return the own page of %s, which links %s',
    (url, siteUrl, expected) => {
      const value = {
        url,
        content: `
          <?xml version="1.0" encoding="UTF-8"?>
          <rss version="2.0">
            <channel>
              <link>${siteUrl}</link>
            </channel>
          </rss>
        `,
      }

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
    },
  )

  it('should keep the front page of a SourceForge feed that names no project', () => {
    const value = {
      url: 'https://sourceforge.net/api/file/index/project-id/1922577/mtime/desc/limit/20/rss',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0">
          <channel>
            <link>https://sourceforge.net/</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://sourceforge.net/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should keep a site link below the front page', () => {
    const value = {
      url: 'https://sourceforge.net/p/lzmautils/discussion/708858/feed.rss',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0">
          <channel>
            <link>https://sourceforge.net/p/lzmautils/discussion/</link>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://sourceforge.net/p/lzmautils/discussion/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  const authorPageFeeds: Array<[string, string]> = [
    [
      'https://www.youtube.com/feeds/videos.xml?playlist_id=UULFXuqSBlHAE6Xw-yeJA0Tunw',
      'https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw',
    ],
    ['https://feed.cnblogs.com/blog/u/118754/rss/', 'https://www.cnblogs.com/vamei/'],
  ]

  it.each(authorPageFeeds)(
    'should return the author page of %s, which has no site link',
    (url, expected) => {
      const value = {
        url,
        content: `
          <?xml version="1.0" encoding="UTF-8"?>
          <feed xmlns="http://www.w3.org/2005/Atom">
            <author>
              <uri>${expected}</uri>
            </author>
          </feed>
        `,
      }

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
    },
  )

  it('should fall back to origin for an RSS feed that names no site', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0">
          <channel>
            <title>Example</title>
          </channel>
        </rss>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should prefer the site link of a platform feed over its author page', () => {
    const value = {
      url: 'https://www.youtube.com/feeds/videos.xml?user=LinusTechTips',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="alternate" href="https://www.youtube.com/user/LinusTechTips"/>
          <author>
            <uri>https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw</uri>
          </author>
        </feed>
      `,
    }
    const expected = 'https://www.youtube.com/user/LinusTechTips'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should return the first author page that is on the platform', () => {
    const value = {
      url: 'https://feed.cnblogs.com/blog/u/118754/rss/',
      content: `
        <feed xmlns="http://www.w3.org/2005/Atom">
          <author>
            <uri>https://example.com/</uri>
          </author>
          <author>
            <uri>https://www.cnblogs.com/vamei/</uri>
          </author>
        </feed>
      `,
    }
    const expected = 'https://www.cnblogs.com/vamei/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should resolve a relative author page against the xml:base of the feed', () => {
    const value = {
      url: 'https://feed.cnblogs.com/blog/u/118754/rss/',
      content: `
        <feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://www.cnblogs.com/">
          <author>
            <uri>vamei/</uri>
          </author>
        </feed>
      `,
    }
    const expected = 'https://www.cnblogs.com/vamei/'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should fall back to origin when resolveUrlFn refuses the author page', () => {
    const value = {
      url: 'https://feed.cnblogs.com/blog/u/118754/rss/',
      content: `
        <feed xmlns="http://www.w3.org/2005/Atom">
          <author>
            <uri>https://www.cnblogs.com/vamei/</uri>
          </author>
        </feed>
      `,
    }
    const refuseUrlFn: ResolveUrlFn = () => undefined
    const expected = 'https://feed.cnblogs.com'

    expect(defaultResolveSiteUrlFn(value, refuseUrlFn)).toBe(expected)
  })

  it('should fall back to origin when a self-hosted feed names an author page on a platform', () => {
    const value = {
      url: 'https://example.com/feed.xml',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <author>
            <uri>https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw</uri>
          </author>
        </feed>
      `,
    }
    const expected = 'https://example.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  it('should fall back to origin when a platform feed names an author page elsewhere', () => {
    const value = {
      url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UULFXuqSBlHAE6Xw-yeJA0Tunw',
      content: `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <author>
            <uri>https://example.com/about</uri>
          </author>
        </feed>
      `,
    }
    const expected = 'https://www.youtube.com'

    expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
  })

  describe('with a matchUrlFn', () => {
    const matchUrlFn: MatchUrlFn = (url) => {
      return url.split('?')[0] ?? url
    }

    const content = `
      <rss version="2.0">
        <channel>
          <link>https://example.com/feed</link>
        </channel>
      </rss>
    `

    it('should return the origin when the site link matches the feed URL', () => {
      const value = {
        url: 'https://example.com/feed?utm_source=mail',
        content,
      }
      const expected = 'https://example.com'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, matchUrlFn)).toBe(expected)
    })

    it('should return the origin when the site link matches the feed URL only in match form', () => {
      const value = {
        url: 'https://example.com/feed',
        content: content.replace('https://example.com/feed', 'https://example.com/feed?ref=site'),
      }
      const expected = 'https://example.com'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, matchUrlFn)).toBe(expected)
    })

    it('should return undefined when only the match form of the origin is the feed URL', () => {
      const value = {
        url: 'https://example.com/?feed=rss2',
        content: content.replace('https://example.com/feed', 'https://example.com/'),
      }
      const matchOriginUrlFn: MatchUrlFn = (url) => {
        return parseUrl(url)?.origin ?? url
      }

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, matchOriginUrlFn)).toBeUndefined()
    })

    it('should return undefined when the origin matches the feed URL too', () => {
      const value = {
        url: 'https://example.com/?feed=rss2',
        content: content.replace('https://example.com/feed', 'https://example.com/'),
      }

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, matchUrlFn)).toBeUndefined()
    })

    it('should return a site link that does not match the feed URL as written', () => {
      const value = {
        url: 'https://example.com/feed',
        content: content.replace('https://example.com/feed', 'https://example.com/blog?lang=en'),
      }
      const expected = 'https://example.com/blog?lang=en'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, matchUrlFn)).toBe(expected)
    })

    const unwrapUrlFn: MatchUrlFn = (url) => {
      return parseUrl(url)?.searchParams.get('to') ?? url
    }

    it('should return the page of a platform feed it reads out of a wrapper', () => {
      const value = {
        url: 'https://example.org/go?to=https://lobste.rs/~alice/stories.rss',
        content: content.replace(
          'https://example.com/feed',
          'https://example.org/go?to=https://lobste.rs/',
        ),
      }
      const expected = 'https://lobste.rs/~alice'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, unwrapUrlFn)).toBe(expected)
    })

    it('should compare the match forms of a front page', () => {
      const moveBlogFn: MatchUrlFn = (url) => {
        return url.replace('github.blog', 'blog.example.com')
      }
      const value = {
        url: 'https://gist.github.com/defunkt.atom',
        content: `
          <feed xmlns="http://www.w3.org/2005/Atom">
            <link rel="alternate" href="https://github.blog/"/>
          </feed>
        `,
      }
      const expected = 'https://gist.github.com/defunkt'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, moveBlogFn)).toBe(expected)
    })

    it('should return the author page it reads out of a wrapper as written', () => {
      const value = {
        url: 'https://www.youtube.com/feeds/videos.xml?playlist_id=UULFXuqSBlHAE6Xw-yeJA0Tunw',
        content: `
          <feed xmlns="http://www.w3.org/2005/Atom">
            <author>
              <uri>https://example.org/go?to=https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw</uri>
            </author>
          </feed>
        `,
      }
      const expected =
        'https://example.org/go?to=https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, unwrapUrlFn)).toBe(expected)
    })

    it('should keep the site link when the page of the feed matches the feed URL', () => {
      const value = {
        url: 'https://gist.github.com/defunkt.atom',
        content: content.replace('https://example.com/feed', 'https://github.blog/'),
      }
      const stripAtomUrlFn: MatchUrlFn = (url) => {
        return url.replace('.atom', '')
      }
      const expected = 'https://github.blog/'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, stripAtomUrlFn)).toBe(expected)
    })

    it('should compare the URLs as they are without one', () => {
      const value = {
        url: 'https://example.com/feed?utm_source=mail',
        content,
      }
      const expected = 'https://example.com/feed'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn)).toBe(expected)
    })

    it('should compare the URLs as they are when it throws', () => {
      const value = {
        url: 'https://example.com/feed?utm_source=mail',
        content,
      }
      const throwingMatchUrlFn: MatchUrlFn = () => {
        throw new Error('Match failed')
      }
      const expected = 'https://example.com/feed'

      expect(defaultResolveSiteUrlFn(value, resolveUrlFn, throwingMatchUrlFn)).toBe(expected)
    })
  })
})

describe('reportError', () => {
  it('should pass the error and the context to onError', () => {
    const calls: Array<{ error: unknown; context: DiscoverErrorContext }> = []
    const error = new Error('Resolver failed')

    reportError((error, context) => calls.push({ error, context }), error, {
      phase: 'resolveUrlFn',
      url: '/feed.xml',
    })
    const expected: Array<{ error: unknown; context: DiscoverErrorContext }> = [
      { error, context: { phase: 'resolveUrlFn', url: '/feed.xml' } },
    ]

    expect(calls).toEqual(expected)
  })

  it('should swallow an error thrown from onError', () => {
    const throwing = () => {
      reportError(
        () => {
          throw new Error('Broken callback')
        },
        new Error('Resolver failed'),
        { phase: 'resolveUrlFn' },
      )
    }

    expect(throwing).not.toThrow()
  })

  it('should do nothing when onError is undefined', () => {
    const throwing = () =>
      reportError(undefined, new Error('Resolver failed'), { phase: 'extractFn' })

    expect(throwing).not.toThrow()
  })

  it('should swallow a rejection from an async onError', async () => {
    const rejections: Array<unknown> = []
    const onUnhandledRejection = (reason: unknown) => {
      rejections.push(reason)
    }

    process.on('unhandledRejection', onUnhandledRejection)
    reportError(() => Promise.reject(new Error('Broken callback')), new Error('Resolver failed'), {
      phase: 'resolveUrlFn',
    })
    await new Promise((resolve) => setTimeout(resolve))
    process.off('unhandledRejection', onUnhandledRejection)

    expect(rejections).toHaveLength(0)
  })
})

describe('attempt', () => {
  it('should return the callback result', () => {
    const value = attempt(
      () => 'https://example.com/feed.xml',
      '/feed.xml',
      'resolveUrlFn',
      undefined,
    )
    const expected = 'https://example.com/feed.xml'

    expect(value).toBe(expected)
  })

  it('should return the fallback when the callback returns undefined', () => {
    const value = attempt(() => undefined, '/feed.xml', 'resolveUrlFn', undefined)
    const expected = '/feed.xml'

    expect(value).toBe(expected)
  })

  it('should return the fallback and report it as the URL when the callback throws', () => {
    const calls: Array<{ error: unknown; context: DiscoverErrorContext }> = []
    const error = new Error('Callback failed')
    const value = attempt(
      () => {
        throw error
      },
      'http://[malformed',
      'resolveUrlFn',
      (error, context) => calls.push({ error, context }),
    )
    const expectedCalls: Array<{ error: unknown; context: DiscoverErrorContext }> = [
      { error, context: { phase: 'resolveUrlFn', url: 'http://[malformed' } },
    ]

    expect(value).toBe('http://[malformed')
    expect(calls).toEqual(expectedCalls)
  })

  it('should report the given URL when the fallback is not a string', () => {
    const contexts: Array<DiscoverErrorContext> = []
    const value = attempt(
      () => {
        throw new Error('Callback failed')
      },
      undefined,
      'resolveSiteUrlFn',
      (_error, context) => contexts.push(context),
      'https://example.com/feed.xml',
    )
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'resolveSiteUrlFn', url: 'https://example.com/feed.xml' },
    ]

    expect(value).toBeUndefined()
    expect(contexts).toEqual(expectedContexts)
  })

  it('should report a rejected promise from an async callback', async () => {
    const contexts: Array<DiscoverErrorContext> = []

    attempt(
      () => Promise.reject(new Error('Async callback failed')),
      undefined,
      'onProgress',
      (_error, context) => contexts.push(context),
      'https://example.com/feed.xml',
    )
    await Promise.resolve()
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'onProgress', url: 'https://example.com/feed.xml' },
    ]

    expect(contexts).toEqual(expectedContexts)
  })

  it('should return the fallback and report a thenable that rejects', async () => {
    const contexts: Array<DiscoverErrorContext> = []
    const thenable: PromiseLike<string> = {
      // biome-ignore lint/suspicious/noThenProperty: A thenable is the input under test.
      then: (_onFulfilled, onRejected) => {
        // biome-ignore lint/plugin/noThen: The thenable under test hands its rejection to onRejected.
        return Promise.reject(new Error('Thenable failed')).then(undefined, onRejected)
      },
    }
    const value = attempt(
      () => thenable,
      '/feed.xml',
      'resolveUrlFn',
      (_error, context) => contexts.push(context),
    )
    await new Promise((resolve) => setTimeout(resolve))
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'resolveUrlFn', url: '/feed.xml' },
    ]

    expect(value).toBe('/feed.xml')
    expect(contexts).toEqual(expectedContexts)
  })
})

describe('normalizeUriEntry', () => {
  const resolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
    return parseUrl(url, baseUrl)?.href
  }
  const composedResolveUrlFn: ResolveUrlFn = composeDiscoverHooks({}).resolveUrl

  it('should normalize string entry', () => {
    const value = { uri: '/feed.xml' }
    const expected = { uri: 'https://example.com/feed.xml' }

    expect(normalizeUriEntry(value, resolveUrlFn, 'https://example.com')).toEqual(expected)
  })

  it('should normalize array entry', () => {
    const value = { uri: ['/feed/', '?feed=rss'] }
    const expected = {
      uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'],
    }

    expect(normalizeUriEntry(value, resolveUrlFn, 'https://example.com')).toEqual(expected)
  })

  it('should apply resolveUrlFn to each alternative in array', () => {
    const value = { uri: ['/feed/atom/', '?feed=atom', '/rss.xml'] }
    const expected = {
      uri: [
        'https://example.com/feed/atom/',
        'https://example.com/?feed=atom',
        'https://example.com/rss.xml',
      ],
    }

    expect(normalizeUriEntry(value, resolveUrlFn, 'https://example.com')).toEqual(expected)
  })

  it('should handle undefined baseUrl for string entry', () => {
    const value = { uri: 'https://example.com/feed.xml' }
    const expected = { uri: 'https://example.com/feed.xml' }

    expect(normalizeUriEntry(value, resolveUrlFn, undefined)).toEqual(expected)
  })

  it('should handle undefined baseUrl for array entry', () => {
    const value = { uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'] }
    const expected = {
      uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'],
    }

    expect(normalizeUriEntry(value, resolveUrlFn, undefined)).toEqual(expected)
  })

  it('should handle single-element array', () => {
    const value = { uri: ['/feed.xml'] }
    const expected = { uri: ['https://example.com/feed.xml'] }

    expect(normalizeUriEntry(value, resolveUrlFn, 'https://example.com')).toEqual(expected)
  })

  it('should preserve hint on string entry', () => {
    const value = {
      uri: '/feed.xml',
      hint: { key: 'test:feed', label: 'Feed' },
    }
    const expected = {
      uri: 'https://example.com/feed.xml',
      hint: { key: 'test:feed', label: 'Feed' },
    }

    expect(normalizeUriEntry(value, resolveUrlFn, 'https://example.com')).toEqual(expected)
  })

  it('should preserve hint on array entry', () => {
    const value = {
      uri: ['/feed/', '?feed=rss'],
      hint: { key: 'test:feed', label: 'Feed' },
    }
    const expected = {
      uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'],
      hint: { key: 'test:feed', label: 'Feed' },
    }

    expect(normalizeUriEntry(value, resolveUrlFn, 'https://example.com')).toEqual(expected)
  })

  it('should return undefined for a uri with a non-http scheme', () => {
    const value = { uri: 'javascript:subscribe()' }

    expect(normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/')).toBeUndefined()
  })

  it('should drop alternatives with a non-http scheme', () => {
    const value = { uri: ['mailto:rss@example.com', '/feed.xml'] }
    const expected = { uri: ['https://example.com/feed.xml'] }

    expect(normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/')).toEqual(expected)
  })

  it('should return undefined when no alternative has an http scheme', () => {
    const value = { uri: ['javascript:subscribe()', 'mailto:rss@example.com'] }

    expect(normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/')).toBeUndefined()
  })

  it('should return undefined for a file with an ignored extension', () => {
    const value = { uri: 'https://example.com/rss/episode.mp3' }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toBeUndefined()
  })

  it('should return undefined for an episode behind a tracking prefix with a feed segment', () => {
    const value = {
      uri: 'https://prefix.example.com/e/tracker.example.com/redirect.mp3/prefix.example.org/e/tracker.example.org/rss/p/media.example.net/show/episode.mp3',
    }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toBeUndefined()
  })

  it('should return undefined for an ignored file with a query string', () => {
    const value = { uri: 'https://example.com/episode.MP3?ref=feed' }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toBeUndefined()
  })

  it('should drop ignored alternatives', () => {
    const value = { uri: ['/episode.mp3', '/feed.xml'] }
    const expected = { uri: ['https://example.com/feed.xml'] }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toEqual(expected)
  })

  it('should drop the alternatives whose match form is an ignored file', () => {
    const value = {
      uri: ['https://example.org/go?to=https://example.com/1.mp3', 'https://example.com/feed.xml'],
    }
    const unwrapUrlFn: MatchUrlFn = (url) => {
      return parseUrl(url)?.searchParams.get('to') ?? url
    }
    const expected = { uri: ['https://example.com/feed.xml'] }

    const result = normalizeUriEntry(
      value,
      composedResolveUrlFn,
      'https://example.com/',
      ['mp3'],
      unwrapUrlFn,
    )

    expect(result).toEqual(expected)
  })

  it('should drop an ignored alternative whose match form is a key with no scheme', () => {
    const value = { uri: ['https://example.com/1.mp3', 'https://example.com/feed.xml'] }
    const expected = { uri: ['https://example.com/feed.xml'] }

    const result = normalizeUriEntry(
      value,
      composedResolveUrlFn,
      'https://example.com/',
      ['mp3'],
      (url) => url.replace('https://', ''),
    )

    expect(result).toEqual(expected)
  })

  it('should keep a file whose extension is not ignored', () => {
    const value = { uri: 'https://example.com/favicon.png' }
    const expected = { uri: 'https://example.com/favicon.png' }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toEqual(expected)
  })

  it('should keep every file when no extensions are ignored', () => {
    const value = { uri: 'https://example.com/episode.mp3' }
    const expected = { uri: 'https://example.com/episode.mp3' }

    expect(normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/')).toEqual(expected)
  })

  it('should keep a path segment named after an ignored extension', () => {
    const value = { uri: 'https://example.com/feed/mp3/' }
    const expected = { uri: 'https://example.com/feed/mp3/' }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toEqual(expected)
  })

  it('should keep a uri whose query names an ignored file', () => {
    const value = { uri: 'https://example.com/feed.php?file=episode.mp3' }
    const expected = { uri: 'https://example.com/feed.php?file=episode.mp3' }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'https://example.com/', ['mp3'])

    expect(result).toEqual(expected)
  })

  it('should return undefined for a relative uri resolved against a file base', () => {
    const value = { uri: '/feed.xml' }

    const result = normalizeUriEntry(value, composedResolveUrlFn, 'file:///Users/alice/saved.html')

    expect(result).toBeUndefined()
  })

  it('should return undefined for a relative uri when resolveUrlFn returns undefined', () => {
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = { uri: '/feed.xml' }

    expect(normalizeUriEntry(value, resolveNothingFn, undefined)).toBeUndefined()
  })

  it('should return undefined for an absolute uri when resolveUrlFn returns undefined', () => {
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = { uri: 'https://example.com/feed.xml' }

    expect(normalizeUriEntry(value, resolveNothingFn, undefined)).toBeUndefined()
  })

  it('should return undefined for array uris when resolveUrlFn returns undefined', () => {
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = { uri: ['/feed/', '?feed=rss'] }

    expect(normalizeUriEntry(value, resolveNothingFn, undefined)).toBeUndefined()
  })

  it('should return undefined for a relative uri the default cannot resolve with no base', () => {
    const value = { uri: '/feed.xml' }

    expect(normalizeUriEntry(value, composedResolveUrlFn, undefined)).toBeUndefined()
  })
})

describe('omitReadPages', () => {
  const readPageUrls = ['https://example.com/']
  const readUrlAsIs = (url: string) => url

  it('should return the entry when no alternative points at a read page', () => {
    const value = { uri: ['https://example.com/feed', 'https://example.com/rss'] }

    expect(omitReadPages(value, readPageUrls, readUrlAsIs)).toBe(value)
  })

  it('should return undefined when the entry points at a read page with a hash', () => {
    const value = { uri: 'https://example.com/#feeds' }

    expect(omitReadPages(value, readPageUrls, readUrlAsIs)).toBeUndefined()
  })

  it('should drop only the alternatives that point at a read page', () => {
    const value = {
      uri: ['https://example.com/#', 'https://example.com/feed'],
      hint: undefined,
    }
    const expected = { uri: 'https://example.com/feed' }

    expect(omitReadPages(value, readPageUrls, readUrlAsIs)).toEqual(expected)
  })

  it('should keep several alternatives as an array', () => {
    const value = {
      uri: ['https://example.com/', 'https://example.com/feed', 'https://example.com/rss'],
    }
    const expected = { uri: ['https://example.com/feed', 'https://example.com/rss'] }

    expect(omitReadPages(value, readPageUrls, readUrlAsIs)).toEqual(expected)
  })
})
