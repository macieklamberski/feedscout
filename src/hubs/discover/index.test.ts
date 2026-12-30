import { describe, expect, it } from 'bun:test'
import { normalizeUrl, parseUrl } from 'trousse'
import type {
  DiscoverErrorContext,
  DiscoverInput,
  DiscoverInputObject,
  DiscoverResult,
  FetchFn,
  FetchFnOptions,
  FetchFnResponse,
  MatchUrlFn,
  ResolveUrlFn,
} from '../../common/types.js'
import { defaultExtractFn } from '../../feeds/extractors.js'
import { discoverFeeds } from '../../feeds/index.js'
import type { FeedResult } from '../../feeds/types.js'
import { discoverHubs } from './index.js'
import type { HubResult } from './types.js'

const createMockFetch = (body: string, headers: Record<string, string> = {}): FetchFn => {
  return async (url: string) => ({
    headers: new Headers(headers),
    body,
    url,
    status: 200,
  })
}

describe('discoverHubs', () => {
  describe('combined results', () => {
    it('should return hubs from both headers and HTML', async () => {
      const html = '<link rel="hub" href="https://html-hub.example.com/">'
      const mockFetch = createMockFetch(html, {
        link: '<https://header-hub.example.com/>; rel="hub"',
      })
      const value = await discoverHubs('https://example.com/', { fetchFn: mockFetch })
      const expected = [
        {
          hub: 'https://header-hub.example.com/',
          topic: 'https://example.com/',
        },
        {
          hub: 'https://html-hub.example.com/',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should leave the # part of the input out of the topic', async () => {
      const mockFetch = createMockFetch('<link rel="hub" href="https://hub.example.com/">')
      const value = await discoverHubs('https://example.com/feed#latest', { fetchFn: mockFetch })
      const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed' }]

      expect(value).toEqual(expected)
    })

    it('should leave the # part of an object input out of the topic', async () => {
      const value = await discoverHubs({
        url: 'https://example.com/feed#latest',
        content: '<link rel="hub" href="https://hub.example.com/">',
      })
      const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed' }]

      expect(value).toEqual(expected)
    })

    const typedInputs: Array<DiscoverInput> = [
      'https://Example.com',
      { url: 'https://Example.com', content: '<link rel="hub" href="https://hub.example.com/">' },
    ]

    it.each(typedInputs)('should give the topic of %j as typed', async (value) => {
      const fetchFn: FetchFn = async () => ({
        headers: new Headers(),
        body: '<link rel="hub" href="https://hub.example.com/">',
        url: 'https://example.com/',
        status: 200,
      })
      const expected = [{ hub: 'https://hub.example.com/', topic: 'https://Example.com' }]

      expect(await discoverHubs(value, { fetchFn })).toEqual(expected)
    })

    it('should report an object input without a url and keep its full links', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = await discoverHubs(
        {
          url: '',
          content:
            '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="https://example.com/">',
        },
        {
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/' }]
      const expectedContexts: Array<DiscoverErrorContext> = [{ phase: 'fetchInput', url: '' }]

      expect(value).toEqual(expected)
      expect(contexts).toEqual(expectedContexts)
    })

    it('should leave the "#" part of a refused object url out of the topic', async () => {
      const value = await discoverHubs({
        url: 'file:///feed.xml#top',
        content: '<link rel="hub" href="https://hub.example.com/">',
      })
      const expected = [{ hub: 'https://hub.example.com/', topic: 'file:///feed.xml' }]

      expect(value).toEqual(expected)
    })

    it('should use the URL before a temporary redirect as the topic', async () => {
      const redirectFetch: FetchFn = async () => ({
        headers: new Headers({ link: '</header-hub>; rel="hub"' }),
        body: '<link rel="hub" href="/html-hub">',
        url: 'https://cdn.example.com/feed.xml?expires=300',
        status: 200,
        redirects: [{ url: 'https://example.com/feed', status: 302 }],
      })
      const value = await discoverHubs('https://example.com/feed', { fetchFn: redirectFetch })
      const expected = [
        { hub: 'https://cdn.example.com/header-hub', topic: 'https://example.com/feed' },
        { hub: 'https://cdn.example.com/html-hub', topic: 'https://example.com/feed' },
      ]

      expect(value).toEqual(expected)
    })

    const feedsWithHub = [
      '{"version":"https://jsonfeed.org/version/1.1","title":"Blog","items":[],"hubs":[{"type":"WebSub","url":"/hub"}]}',
      '<feed xmlns="http://www.w3.org/2005/Atom"><title>Blog</title><link rel="hub" href="/hub"/></feed>',
    ]

    it.each(feedsWithHub)('should keep the topic and move the hub of the feed %s', async (body) => {
      const redirectFetch: FetchFn = async () => ({
        headers: new Headers(),
        body,
        url: 'https://cdn.example.com/feed.xml?expires=300',
        status: 200,
        redirects: [{ url: 'https://example.com/feed', status: 302 }],
      })
      const value = await discoverHubs('https://example.com/feed', {
        methods: ['feed'],
        fetchFn: redirectFetch,
      })
      const expected = [{ hub: 'https://cdn.example.com/hub', topic: 'https://example.com/feed' }]

      expect(value).toEqual(expected)
    })

    it('should use the target of a permanent redirect as the topic', async () => {
      const redirectFetch: FetchFn = async () => ({
        headers: new Headers(),
        body: '<link rel="hub" href="https://hub.example.com/">',
        url: 'https://example.com/feed/',
        status: 200,
        redirects: [{ url: 'https://example.com/feed', status: 301 }],
      })
      const value = await discoverHubs('https://example.com/feed', { fetchFn: redirectFetch })
      const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed/' }]

      expect(value).toEqual(expected)
    })

    it('should prefer a self link to the URL before a temporary redirect', async () => {
      const redirectFetch: FetchFn = async () => ({
        headers: new Headers(),
        body: '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="https://example.com/feed.xml">',
        url: 'https://cdn.example.com/feed.xml?expires=300',
        status: 200,
        redirects: [{ url: 'https://example.com/feed', status: 302 }],
      })
      const value = await discoverHubs('https://example.com/feed', { fetchFn: redirectFetch })
      const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' }]

      expect(value).toEqual(expected)
    })

    it('should keep a self link that names the final URL of a temporary redirect', async () => {
      const redirectFetch: FetchFn = async () => ({
        headers: new Headers(),
        body: '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="https://cdn.example.com/feed.xml">',
        url: 'https://cdn.example.com/feed.xml',
        status: 200,
        redirects: [{ url: 'https://example.com/feed', status: 302 }],
      })
      const value = await discoverHubs('https://example.com/feed', { fetchFn: redirectFetch })
      const expected = [
        { hub: 'https://hub.example.com/', topic: 'https://cdn.example.com/feed.xml' },
      ]

      expect(value).toEqual(expected)
    })

    it('should keep the refused url of an input object as given for the topic', async () => {
      const value = await discoverHubs({
        url: 'file:///Users/alice/my feed.xml',
        content: '<link rel="hub" href="https://hub.example.com/">',
      })
      const expected = [
        { hub: 'https://hub.example.com/', topic: 'file:///Users/alice/my feed.xml' },
      ]

      expect(value).toEqual(expected)
    })

    // The hubs of a page typed as `https://example.com`, for string and object input.
    const discoverHubsOfBothForms = async (link: string, content: string) => {
      const url = 'https://example.com'

      return {
        string: await discoverHubs(url, { fetchFn: createMockFetch(content, { link }) }),
        object: await discoverHubs({ url, content, headers: new Headers({ link }) }),
      }
    }

    it('should return a hub once when only the HTML names the typed page', async () => {
      const link = '<https://hub.example.org/>; rel="hub"'
      const content = '<link rel="hub" href="https://hub.example.org/"><link rel="self" href="/">'
      const value = await discoverHubsOfBothForms(link, content)
      const expected = [{ hub: 'https://hub.example.org/', topic: 'https://example.com/' }]

      expect(value).toEqual({ string: expected, object: expected })
    })

    it('should return a hub once when only the headers name the typed page', async () => {
      const link = '<https://hub.example.org/>; rel="hub", <https://example.com/>; rel="self"'
      const content = '<link rel="hub" href="https://hub.example.org/">'
      const value = await discoverHubsOfBothForms(link, content)
      const expected = [{ hub: 'https://hub.example.org/', topic: 'https://example.com/' }]

      expect(value).toEqual({ string: expected, object: expected })
    })

    it('should return a hub once when two self links spell the typed page differently', async () => {
      const link = '<https://hub.example.org/>; rel="hub", <https://example.com>; rel="self"'
      const content = '<link rel="hub" href="https://hub.example.org/"><link rel="self" href="/">'
      const value = await discoverHubsOfBothForms(link, content)
      const expected = [{ hub: 'https://hub.example.org/', topic: 'https://example.com/' }]

      expect(value).toEqual({ string: expected, object: expected })
    })

    it('should return a hub for each topic when only one self link names the typed page', async () => {
      const link = '<https://hub.example.org/>; rel="hub", <https://example.com/>; rel="self"'
      const content =
        '<link rel="hub" href="https://hub.example.org/"><link rel="self" href="/feed">'
      const value = await discoverHubsOfBothForms(link, content)
      const expected = [
        { hub: 'https://hub.example.org/', topic: 'https://example.com/' },
        { hub: 'https://hub.example.org/', topic: 'https://example.com/feed' },
      ]

      expect(value).toEqual({ string: expected, object: expected })
    })

    it('should return a hub for each topic when a self link names another page', async () => {
      const link = '<https://hub.example.org/>; rel="hub"'
      const content =
        '<link rel="hub" href="https://hub.example.org/"><link rel="self" href="/feed">'
      const value = await discoverHubsOfBothForms(link, content)
      const expected = [
        { hub: 'https://hub.example.org/', topic: 'https://example.com' },
        { hub: 'https://hub.example.org/', topic: 'https://example.com/feed' },
      ]

      expect(value).toEqual({ string: expected, object: expected })
    })

    it('should return only HTML hub when headers have no hub', async () => {
      const html = '<link rel="hub" href="https://html-hub.example.com/">'
      const mockFetch = createMockFetch(html, {
        link: '<https://example.com/feed.xml>; rel="self"',
      })
      const value = await discoverHubs('https://example.com/', { fetchFn: mockFetch })
      const expected = [
        {
          hub: 'https://html-hub.example.com/',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return a hub found by both the feed and HTML methods once', async () => {
      const feed = `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="hub" href="https://feed-hub.example.com/"/>
          <link rel="self" href="https://example.com/feed.xml"/>
        </feed>
      `
      const mockFetch = createMockFetch(feed, {
        link: '<https://header-hub.example.com/>; rel="hub"',
      })
      const value = await discoverHubs('https://example.com/feed.xml', { fetchFn: mockFetch })
      const expected = [
        {
          hub: 'https://header-hub.example.com/',
          topic: 'https://example.com/feed.xml',
        },
        {
          hub: 'https://feed-hub.example.com/',
          topic: 'https://example.com/feed.xml',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('methods options', () => {
    it('should skip headers method when disabled', async () => {
      const html = '<link rel="hub" href="https://html-hub.example.com/">'
      const mockFetch = createMockFetch(html, {
        link: '<https://header-hub.example.com/>; rel="hub"',
      })
      const value = await discoverHubs('https://example.com/', {
        fetchFn: mockFetch,
        methods: ['html'],
      })
      const expected = [
        {
          hub: 'https://html-hub.example.com/',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should skip HTML method when disabled', async () => {
      const html = '<link rel="hub" href="https://html-hub.example.com/">'
      const mockFetch = createMockFetch(html)
      const value = await discoverHubs('https://example.com/', {
        fetchFn: mockFetch,
        methods: ['headers'],
      })

      expect(value).toHaveLength(0)
    })

    it('should skip feed method when disabled', async () => {
      const jsonFeed = JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1',
        title: 'Test',
        hubs: [{ type: 'WebSub', url: 'https://feed-hub.example.com/' }],
      })
      const mockFetch = createMockFetch(jsonFeed)
      const value = await discoverHubs('https://example.com/', {
        fetchFn: mockFetch,
        methods: ['headers', 'html'],
      })

      expect(value).toHaveLength(0)
    })

    it('should return empty array for empty methods array', async () => {
      const html = '<link rel="hub" href="https://html-hub.example.com/">'
      const headers = new Headers({
        link: '<https://header-hub.example.com/>; rel="hub"',
      })
      const value = await discoverHubs(
        { url: 'https://example.com/', content: html, headers },
        { methods: [] },
      )

      expect(value).toHaveLength(0)
    })

    it('should use only feed method when specified', async () => {
      const feed = `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="hub" href="https://feed-hub.example.com/"/>
          <link rel="self" href="https://example.com/feed.xml"/>
        </feed>
      `
      const mockFetch = createMockFetch(feed, {
        link: '<https://header-hub.example.com/>; rel="hub"',
      })
      const value = await discoverHubs('https://example.com/', {
        fetchFn: mockFetch,
        methods: ['feed'],
      })
      const expected = [
        {
          hub: 'https://feed-hub.example.com/',
          topic: 'https://example.com/feed.xml',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('onError option', () => {
    it('should report a failed input fetch', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = await discoverHubs('https://example.com/feed.xml', {
        fetchFn: () => Promise.reject(new Error('Input fetch failed')),
        onError: (_error, context) => {
          contexts.push(context)
        },
      })
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'fetchInput', url: 'https://example.com/feed.xml' },
      ]

      expect(value).toHaveLength(0)
      expect(contexts).toEqual(expectedContexts)
    })

    it('should report a throwing resolveUrlFn', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const html = '<link rel="hub" href="http://[malformed">'
      const throwingResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        return new URL(url, baseUrl).href
      }

      await discoverHubs(
        { url: 'https://example.com/', content: html },
        {
          methods: ['html'],
          resolveUrlFn: throwingResolveUrlFn,
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'resolveUrlFn', url: 'http://[malformed' },
      ]

      expect(contexts).toEqual(expectedContexts)
    })
  })

  describe('resolveUrlFn option', () => {
    it('should drop an empty hub link in headers', async () => {
      const headers = new Headers({
        link: '<>; rel="hub", <https://example.com/feed.xml>; rel="self"',
      })
      const value = await discoverHubs(
        { url: 'https://example.com/feed.xml', headers },
        { methods: ['headers'] },
      )

      expect(value).toHaveLength(0)
    })

    it('should drop a malformed hub URL when resolveUrlFn throws', async () => {
      const html = '<link rel="hub" href="http://[malformed">'
      const throwingResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        return new URL(url, baseUrl).href
      }
      const value = await discoverHubs(
        { url: 'https://example.com/', content: html },
        {
          methods: ['html'],
          resolveUrlFn: throwingResolveUrlFn,
        },
      )

      expect(value).toHaveLength(0)
    })

    it('should use custom resolveUrlFn for HTML hubs', async () => {
      const html = '<link rel="hub" href="/hub">'
      const customResolveUrlFn: ResolveUrlFn = (url) => {
        return url.startsWith('/') ? `https://custom.example.com${url}` : url
      }
      const value = await discoverHubs(
        { url: 'https://example.com/', content: html },
        {
          methods: ['html'],
          resolveUrlFn: customResolveUrlFn,
        },
      )
      const expected = [
        {
          hub: 'https://custom.example.com/hub',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should use custom resolveUrlFn for header hubs', async () => {
      const headers = new Headers({
        link: '</hub>; rel="hub"',
      })
      const customResolveUrlFn: ResolveUrlFn = (url) => {
        return url.startsWith('/') ? `https://custom.example.com${url}` : url
      }
      const value = await discoverHubs(
        { url: 'https://example.com/', headers },
        {
          methods: ['headers'],
          resolveUrlFn: customResolveUrlFn,
        },
      )
      const expected = [
        {
          hub: 'https://custom.example.com/hub',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should use custom resolveUrlFn for self URLs', async () => {
      const html =
        '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="/feed.xml">'
      const customResolveUrlFn: ResolveUrlFn = (url) => {
        if (url.startsWith('/')) {
          return `https://normalized.example.com${url}`
        }
        return url
      }
      const value = await discoverHubs(
        { url: 'https://example.com/', content: html },
        {
          methods: ['html'],
          resolveUrlFn: customResolveUrlFn,
        },
      )
      const expected = [
        {
          hub: 'https://hub.example.com/',
          topic: 'https://normalized.example.com/feed.xml',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('matchUrlFn option', () => {
    it('should return two spellings of one hub once', async () => {
      const headers = new Headers({
        link: '<http://hub.example.com/>; rel="hub"',
      })
      const html = '<link rel="hub" href="https://hub.example.com/">'
      const matchUrlFn: MatchUrlFn = (url) => {
        return normalizeUrl(url, { stripScheme: true })
      }
      const value = await discoverHubs(
        { url: 'https://example.com/', headers, content: html },
        { matchUrlFn },
      )
      const expected = [
        {
          hub: 'http://hub.example.com/',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return one hub announced for two spellings of its topic once', async () => {
      const headers = new Headers({
        link: '<https://hub.example.com/>; rel="hub", <https://example.com/feed.xml?utm_source=rss>; rel="self"',
      })
      const html =
        '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="https://example.com/feed.xml">'
      const matchUrlFn: MatchUrlFn = (url) => {
        return normalizeUrl(url, { stripQueryParams: ['utm_source'] })
      }
      const value = await discoverHubs(
        { url: 'https://example.com/feed.xml', headers, content: html },
        { matchUrlFn },
      )
      const expected = [
        {
          hub: 'https://hub.example.com/',
          topic: 'https://example.com/feed.xml?utm_source=rss',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should report every throw of matchUrlFn and keep the hub once', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const headers = new Headers({
        link: '<https://hub.example.com/>; rel="hub"',
      })
      const html = '<link rel="hub" href="https://hub.example.com/">'
      const value = await discoverHubs(
        { url: 'https://example.com/', headers, content: html },
        {
          matchUrlFn: () => {
            throw new Error('Broken matchUrlFn')
          },
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expected = [
        {
          hub: 'https://hub.example.com/',
          topic: 'https://example.com/',
        },
      ]
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'platformHandler', url: 'https://hub.example.com/' },
        { phase: 'platformHandler', url: 'https://example.com/' },
        { phase: 'platformHandler', url: 'https://hub.example.com/' },
        { phase: 'platformHandler', url: 'https://example.com/' },
      ]

      expect(value).toEqual(expected)
      expect(contexts).toEqual(expectedContexts)
    })
  })

  describe('input normalization', () => {
    it('should give no hubs for an input object without a url', async () => {
      const content = '<link rel="hub" href="/hub">'
      // @ts-expect-error: This is for testing purposes.
      const value = await discoverHubs({ content })

      expect(value).toHaveLength(0)
    })

    it('should read an input object URL as the caller repairUrlFn gives it', async () => {
      const value = {
        url: 'https://old.example.com/feed',
        content: '<link rel="hub" href="/hub"><link rel="self" href="/feed">',
      }
      const expected = [
        {
          hub: 'https://example.com/hub',
          topic: 'https://example.com/feed',
        },
      ]
      const hubs = await discoverHubs(value, {
        methods: ['html'],
        repairUrlFn: (url) => url.replace('old.example.com', 'example.com'),
      })

      expect(hubs).toEqual(expected)
    })

    it('should work with input object containing headers', async () => {
      const headers = new Headers({
        link: '<https://hub.example.com/>; rel="hub", <https://example.com/feed.xml>; rel="self"',
      })
      const value = await discoverHubs({
        url: 'https://example.com/feed.xml',
        headers,
      })
      const expected = [
        {
          hub: 'https://hub.example.com/',
          topic: 'https://example.com/feed.xml',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should work with input object containing content', async () => {
      const html = '<link rel="hub" href="https://hub.example.com/">'
      const value = await discoverHubs({
        url: 'https://example.com/',
        content: html,
      })
      const expected = [
        {
          hub: 'https://hub.example.com/',
          topic: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should work with input object containing feed content', async () => {
      const feed = `
        <?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <link rel="hub" href="https://hub.example.com/"/>
          <link rel="self" href="https://example.com/feed.xml"/>
        </feed>
      `
      const value = await discoverHubs(
        { url: 'https://example.com/feed.xml', content: feed },
        { methods: ['feed'] },
      )
      const expected = [
        {
          hub: 'https://hub.example.com/',
          topic: 'https://example.com/feed.xml',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return empty array for input with only url and no content or headers', async () => {
      const value = await discoverHubs({ url: 'https://example.com/' })

      expect(value).toHaveLength(0)
    })

    it('should fetch the input with a feed-first accept header', async () => {
      const receivedHeaders: Record<string, FetchFnOptions['headers']> = {}
      const fetchFn: FetchFn = (url, options) => {
        receivedHeaders[url] = options?.headers

        return createMockFetch('')(url)
      }

      await discoverHubs('https://example.com/feed.xml', { fetchFn })

      const accept = new Headers(receivedHeaders['https://example.com/feed.xml']).get('accept')

      expect(accept).toBe(
        'application/atom+xml, application/rss+xml, application/feed+json, application/rdf+xml, application/rss;q=0.9, text/rss;q=0.9, text/rss+xml;q=0.9, application/x-rss+xml;q=0.9, application/atom;q=0.9, application/x.atom+xml;q=0.9, application/x-atom+xml;q=0.9, text/atom+xml;q=0.9, text/atom;q=0.9, text/rdf;q=0.9, text/rdf+xml;q=0.9, application/xml;q=0.8, text/xml;q=0.8, application/json;q=0.8, text/plain;q=0.1, text/html;q=0.7, application/xhtml+xml;q=0.7',
      )
    })

    it('should return empty array when initial URL fetch throws', async () => {
      const fetchFn: FetchFn = () => {
        throw new Error('Connection refused')
      }
      const value = await discoverHubs('https://example.com/', { fetchFn })

      expect(value).toHaveLength(0)
    })
  })

  describe('inside a custom extractFn', () => {
    const feedBody =
      '<feed xmlns="http://www.w3.org/2005/Atom"><title>Blog</title><link rel="hub" href="/hub"/></feed>'
    const answers: Record<string, FetchFnResponse> = {
      'https://example.com/': {
        headers: new Headers(),
        body: '<link rel="alternate" type="application/atom+xml" href="/feed">',
        url: 'https://example.com/',
        status: 200,
      },
      'https://example.com/feed': {
        headers: new Headers(),
        body: feedBody,
        url: 'https://cdn.example.com/feed.xml?expires=300',
        status: 200,
        redirects: [{ url: 'https://example.com/feed', status: 302 }],
      },
    }
    const discoverFeedsAndHubs = async (
      input: DiscoverInput,
      discoverPageHubs = (page: DiscoverInputObject) => discoverHubs(page),
    ) => {
      const hubs: Array<HubResult> = []
      const feeds = await discoverFeeds(input, {
        methods: ['html'],
        fetchFn: async (url) => answers[url],
        extractFn: async (page) => {
          hubs.push(...(await discoverPageHubs(page)))

          return defaultExtractFn(page)
        },
      })

      return { urls: feeds.map(({ url }) => url), hubs }
    }

    const inputsOfRedirectedFeed = ['https://example.com/', 'https://example.com/feed']

    it.each(inputsOfRedirectedFeed)('should name the topic as the result of %s', async (value) => {
      const expected = {
        urls: ['https://example.com/feed'],
        hubs: [{ hub: 'https://cdn.example.com/hub', topic: 'https://example.com/feed' }],
      }

      expect(await discoverFeedsAndHubs(value)).toEqual(expected)
    })

    const pageCopies: Array<(page: DiscoverInputObject) => DiscoverInputObject> = [
      (page) => ({ ...page }),
      (page) => ({ ...page, content: `${page.content}\n` }),
      (page) => ({ ...page, headers: new Headers({ link: '</hub>; rel="hub"' }) }),
      ({ status, ...page }) => page,
    ]

    it.each(pageCopies)(
      'should name the topic as the result for page copy %#',
      async (copyPage) => {
        const value = await discoverFeedsAndHubs('https://example.com/feed', (page) => {
          return discoverHubs(copyPage(page))
        })
        const expected = {
          urls: ['https://example.com/feed'],
          hubs: [{ hub: 'https://cdn.example.com/hub', topic: 'https://example.com/feed' }],
        }

        expect(value).toEqual(expected)
      },
    )

    it('should name the topic by the URL of a copy that has another URL', async () => {
      const { hubs } = await discoverFeedsAndHubs('https://example.com/feed', (page) => {
        return discoverHubs({ ...page, url: 'https://example.org/feed.xml' })
      })
      const expected = [{ hub: 'https://example.org/hub', topic: 'https://example.org/feed.xml' }]

      expect(hubs).toEqual(expected)
    })

    it('should name the topic by the final URL for a copy made through JSON', async () => {
      const { hubs } = await discoverFeedsAndHubs('https://example.com/feed', (page) => {
        return discoverHubs(JSON.parse(JSON.stringify({ ...page, headers: undefined })))
      })
      const topics = hubs.map(({ topic }) => topic)

      expect(topics).toEqual(['https://cdn.example.com/feed.xml?expires=300'])
    })

    const pagesAsResults: Array<(page: DiscoverInputObject) => DiscoverResult<FeedResult>> = [
      (page) => ({ ...page, isValid: true, format: 'atom' }),
      (page) => Object.assign(page, { isValid: true as const, format: 'atom' as const }),
      (page) => Object.freeze({ ...page, isValid: true, format: 'atom' }),
    ]

    it.each(pagesAsResults)(
      'should return only the fields of page result %#',
      async (extractFn) => {
        const value = await discoverFeeds('https://example.com/feed', {
          methods: ['html'],
          fetchFn: async (url) => answers[url],
          extractFn,
        })
        const expected = [
          {
            url: 'https://example.com/feed',
            content: feedBody,
            headers: new Headers(),
            status: 200,
            isValid: true as const,
            format: 'atom' as const,
          },
        ]

        expect(value).toEqual(expected)
      },
    )

    it('should give the extractor only the fields of a page that was not redirected', async () => {
      const pages: Array<DiscoverInputObject> = []
      await discoverFeeds('https://example.com/', {
        methods: [],
        fetchFn: async (url) => answers[url],
        extractFn: (page) => {
          pages.push(page)

          return { url: page.url, isValid: false }
        },
      })
      const { headers, body, url, status } = answers['https://example.com/']

      expect(pages).toEqual([{ url, content: String(body), headers, status }])
    })

    it('should name the topic by the URL the extractor sets on the page', async () => {
      const { hubs } = await discoverFeedsAndHubs('https://example.com/feed', (page) => {
        page.url = 'https://example.org/feed.xml'

        return discoverHubs(page)
      })
      const expected = [{ hub: 'https://example.org/hub', topic: 'https://example.org/feed.xml' }]

      expect(hubs).toEqual(expected)
    })

    it('should give no hubs for a page whose URL the hub call refuses', async () => {
      const { hubs } = await discoverFeedsAndHubs('https://example.com/feed', (page) => {
        return discoverHubs(page, {
          resolveUrlFn: (url, baseUrl) => {
            return url.includes('expires=') ? undefined : parseUrl(url, baseUrl)?.href
          },
        })
      })

      expect(hubs).toHaveLength(0)
    })

    it('should resolve the topic with the resolveUrlFn of the hub call', async () => {
      const { hubs } = await discoverFeedsAndHubs('https://example.com/feed', (page) => {
        return discoverHubs(page, {
          resolveUrlFn: (url, baseUrl) => parseUrl(url, baseUrl)?.href.replace('/feed', '/rss'),
        })
      })
      const expected = [{ hub: 'https://cdn.example.com/hub', topic: 'https://example.com/rss' }]

      expect(hubs).toEqual(expected)
    })

    it('should keep a result the extractor gives no URL', async () => {
      const feeds = await discoverFeeds('https://example.com/', {
        methods: ['html'],
        fetchFn: async (url) => answers[url],
        // @ts-expect-error: This is for testing purposes.
        extractFn: ({ url }) => ({ isValid: url !== 'https://example.com/' }),
      })

      expect(feeds).toHaveLength(1)
    })

    it('should return one feed when the extractor names two candidates by their topic', async () => {
      const value = {
        url: 'https://example.com/',
        content: '<link rel="feed" href="/feed#latest"><link rel="feed" href="/rss#latest">',
      }
      const feeds = await discoverFeeds(value, {
        methods: ['html'],
        fetchFn: async (url) => ({
          ...answers['https://example.com/feed'],
          redirects: [{ url, status: 302 }],
        }),
        extractFn: async (page) => {
          const result = await defaultExtractFn(page)
          const [hub] = await discoverHubs(page)

          return hub ? { ...result, url: hub.topic } : result
        },
      })
      const urls = feeds.map(({ url }) => url)

      expect(urls).toEqual(['https://example.com/feed'])
    })

    it('should return one feed when the extractor returns the results of its own feed search', async () => {
      const value = {
        url: 'https://example.com/',
        content: '<link rel="feed" href="/feed#latest"><link rel="feed" href="/rss#latest">',
      }
      const feeds = await discoverFeeds(value, {
        methods: ['html'],
        fetchFn: async (url) => ({
          ...answers['https://example.com/feed'],
          redirects: [{ url, status: 302 }],
        }),
        extractFn: async (page) => {
          const [feed] = await discoverFeeds(page, { methods: ['html'] })

          return feed ?? { url: page.url, isValid: false }
        },
      })
      const urls = feeds.map(({ url }) => url)

      expect(urls).toEqual(['https://example.com/feed#latest'])
    })

    const serverSpellings: Array<Partial<FetchFnResponse>> = [
      {
        redirects: [
          { url: 'https://example.com/feed', status: 301 },
          { url: 'https://example.com/feed?a=1&amp;b=2', status: 302 },
        ],
      },
      {
        url: 'https://example.com/feed?a=1&amp;b=2',
        redirects: [{ url: 'https://example.com/feed', status: 301 }],
      },
    ]

    it.each(serverSpellings)(
      'should keep the spelling of a server in the topic %#',
      async (answer) => {
        const topics: Array<string> = []
        const feeds = await discoverFeeds('https://example.com/feed', {
          methods: ['html'],
          fetchFn: async () => ({ ...answers['https://example.com/feed'], ...answer }),
          extractFn: async (page) => {
            const hubs = await discoverHubs(page)

            topics.push(...hubs.map(({ topic }) => topic))

            return defaultExtractFn(page)
          },
        })

        expect(topics).toEqual(feeds.map(({ url }) => url))
        expect(topics).toEqual(['https://example.com/feed?a=1&amp;b=2'])
      },
    )
  })
})
