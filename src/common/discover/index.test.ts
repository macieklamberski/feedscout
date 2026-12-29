import { describe, expect, it } from 'bun:test'
import { collapseSlashRuns, type FetchFnRedirect, normalizeUrl, resolveUrl, sleep } from 'trousse'
import { discoverFeeds } from '../../feeds/index.js'
import { publiiHandler } from '../../feeds/platforms/publii.js'
import type { FeedResult } from '../../feeds/types.js'
import locales from '../../locales.json' with { type: 'json' }
import type {
  DiscoverErrorContext,
  DiscoverExtractFn,
  DiscoverInput,
  DiscoverProgress,
  DiscoverResult,
  DiscoverStep,
  FetchFn,
  MatchUrlFn,
  RepairUrlFn,
  ResolveUrlFn,
} from '../types.js'
import type { PlatformHandler } from '../uris/platform/types.js'
import { getReadLink, readPageUrl } from '../utils.js'
import { toFetchedUrl } from './utils.js'

const rss = `
  <rss version="2.0">
    <channel>
      <title>Test RSS</title>
      <link>https://example.com</link>
      <description>Test feed</description>
    </channel>
  </rss>
`

const createMockFetch = (responses: Record<string, string>): FetchFn => {
  return async (url: string) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: 200,
  })
}

// A page under the url as a real fetch reports it.
const createPageFetch = (body: string): FetchFn => {
  return async (url) => ({
    headers: new Headers(),
    body,
    url: toFetchedUrl(url),
    status: 200,
  })
}

// discover takes an internal options object, so these tests drive it through discoverFeeds.
describe('discoverFeeds', () => {
  describe('redirects', () => {
    const createRedirectFetch = (redirects: Array<FetchFnRedirect>, url: string): FetchFn => {
      return async () => ({ headers: new Headers(), body: rss, url, status: 200, redirects })
    }

    it('should keep the url asked for after a temporary redirect', async () => {
      const fetchFn = createRedirectFetch(
        [{ url: 'https://example.com/feed', status: 302 }],
        'https://storage.example.com/feed.xml?expires=300',
      )
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris: ['/feed'] } }, fetchFn },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    it('should return the new url after a permanent redirect', async () => {
      const fetchFn = createRedirectFetch(
        [{ url: 'https://example.com/feed', status: 301 }],
        'https://example.com/feed.xml',
      )
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris: ['/feed'] } }, fetchFn },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed.xml'])
    })

    it('should return the url a permanent redirect gave before a temporary one', async () => {
      const fetchFn = createRedirectFetch(
        [
          { url: 'https://example.com/rss', status: 301 },
          { url: 'https://example.com/feed', status: 307 },
        ],
        'https://storage.example.com/feed.xml?expires=300',
      )
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris: ['/rss'] } }, fetchFn },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    it('should keep the url of a feed passed as the input after a temporary redirect', async () => {
      const fetchFn = createRedirectFetch(
        [{ url: 'https://example.com/feed', status: 302 }],
        'https://storage.example.com/feed.xml?expires=300',
      )
      const value = await discoverFeeds('https://example.com/feed', { methods: ['guess'], fetchFn })

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    it('should return the first of two candidates that redirect to one feed', async () => {
      const fetchFn: FetchFn = async (url) => ({
        headers: new Headers(),
        body: rss,
        url: 'https://example.com/feed.xml',
        status: 200,
        redirects: [{ url, status: 302 }],
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris: ['/feed', '/rss'] } }, fetchFn },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    it('should return a feed once when every request ends on another signed url', async () => {
      const fetchFn: FetchFn = async (url) => ({
        headers: new Headers(),
        body: rss,
        url: `https://storage.example.com/feed.xml?from=${encodeURIComponent(url)}`,
        status: 200,
        redirects: [
          { url, status: 301 },
          { url: 'https://example.com/feed', status: 302 },
        ],
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris: ['/index.xml', '/rss'] } }, fetchFn },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    describe('candidates that share one url in a chain', () => {
      const chains: Record<string, { url: string; redirects: Array<FetchFnRedirect> }> = {
        'https://example.com/atom': {
          url: 'https://cdn1.example.net/feed.xml',
          redirects: [
            { url: 'https://example.com/atom', status: 301 },
            { url: 'https://example.com/feed', status: 302 },
          ],
        },
        'https://example.com/rss': {
          url: 'https://cdn1.example.net/feed.xml',
          redirects: [{ url: 'https://example.com/rss', status: 302 }],
        },
        'https://example.com/index.xml': {
          url: 'https://cdn2.example.net/feed.xml',
          redirects: [
            { url: 'https://example.com/index.xml', status: 301 },
            { url: 'https://example.com/feed', status: 302 },
          ],
        },
      }
      const discoverWithDelays = async (
        delays: Record<string, number>,
        uris = ['/atom', '/rss', '/index.xml'],
      ): Promise<Array<string>> => {
        const results = await discoverFeeds(
          { url: 'https://example.com', content: '<html></html>' },
          {
            methods: { guess: { uris } },
            fetchFn: async (url) => {
              await sleep(delays[url] ?? 0)

              return { headers: new Headers(), body: rss, status: 200, ...chains[url] }
            },
          },
        )

        return results.map((result) => result.url)
      }

      it('should return the feed once when the first candidate finishes first', async () => {
        const value = {
          'https://example.com/rss': 10,
          'https://example.com/index.xml': 20,
        }
        const expected = ['https://example.com/feed']

        expect(await discoverWithDelays(value)).toEqual(expected)
      })

      it('should return the feed once when the first candidate finishes last', async () => {
        const value = {
          'https://example.com/index.xml': 10,
          'https://example.com/atom': 20,
        }
        const expected = ['https://example.com/feed']

        expect(await discoverWithDelays(value)).toEqual(expected)
      })

      it('should return the feed once when a dropped candidate links the two others', async () => {
        const value = ['/rss', '/atom', '/index.xml']
        const expected = ['https://example.com/rss']

        expect(await discoverWithDelays({}, value)).toEqual(expected)
      })
    })

    it('should resolve the links of a page against the url it redirected to', async () => {
      const fetchFn: FetchFn = (url) => {
        if (url === 'https://example.com/') {
          return {
            headers: new Headers(),
            body: '<link rel="alternate" type="application/rss+xml" href="feed.xml">',
            url: 'https://example.com/en/',
            status: 200,
            redirects: [{ url, status: 302 }],
          }
        }

        return { headers: new Headers(), body: rss, url, status: 200, redirects: [] }
      }
      const value = await discoverFeeds('https://example.com/', { methods: ['html'], fetchFn })

      expect(value.map((result) => result.url)).toEqual(['https://example.com/en/feed.xml'])
    })

    it('should return the final url when resolveUrlFn refuses the one to keep', async () => {
      const fetchFn = createRedirectFetch(
        [
          { url: 'https://example.com/feed', status: 301 },
          { url: 'https://refused.example.org/feed', status: 302 },
        ],
        'https://example.com/feed.xml',
      )
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn,
          resolveUrlFn: (url, baseUrl) => {
            const resolved = resolveUrl(url, baseUrl)

            return resolved?.includes('refused.example.org') ? undefined : resolved
          },
        },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed.xml'])
    })

    it('should keep a url a custom extractFn sets itself', async () => {
      const fetchFn = createRedirectFetch(
        [{ url: 'https://example.com/feed', status: 302 }],
        'https://example.com/feed.xml',
      )
      const extractFn: DiscoverExtractFn<FeedResult> = () => {
        return { url: 'https://example.com/chosen.xml', isValid: true, format: 'rss' }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '' },
        { methods: { guess: { uris: ['/feed'] } }, fetchFn, extractFn },
      )

      expect(value.map((result) => result.url)).toEqual(['https://example.com/chosen.xml'])
    })
  })

  describe('stopOnFirstMethod', () => {
    it('should fall through to next method when first method URIs are all invalid', async () => {
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/platform-feed' }],
      }
      const mockFetch = createMockFetch({
        'https://example.com': '<html></html>',
        'https://example.com/platform-feed': '<html>Not a feed</html>',
        'https://example.com/guess-feed': rss,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/guess-feed'] },
          },
          fetchFn: mockFetch,
          stopOnFirstMethod: true,
          concurrency: 1,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/guess-feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should stop after first method with valid results', async () => {
      const fetchedUrls: Array<string> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/platform-feed' }],
      }
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: url === 'https://example.com/platform-feed' ? rss : '',
          url,
          status: 200,
        })
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/guess-feed'] },
          },
          fetchFn: mockFetch,
          stopOnFirstMethod: true,
          concurrency: 1,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/platform-feed',
          isValid: true,
          method: 'platform',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
      expect(fetchedUrls).toEqual(['https://example.com/platform-feed'])
    })

    it('should not re-fetch URIs already tested in a previous method group', async () => {
      const fetchedUrls: Array<string> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/shared-feed' }],
      }
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: url === 'https://example.com/guess-feed' ? rss : '',
          url,
          status: 200,
        })
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/shared-feed', '/guess-feed'] },
          },
          fetchFn: mockFetch,
          stopOnFirstMethod: true,
          concurrency: 1,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/guess-feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
      expect(fetchedUrls).toEqual([
        'https://example.com/shared-feed',
        'https://example.com/guess-feed',
      ])
    })

    it('should compose stopOnFirstMethod and stopOnFirstResult', async () => {
      const fetchedUrls: Array<string> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/invalid-feed' }],
      }
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: url.includes('guess') ? rss : '',
          url,
          status: 200,
        })
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/guess-feed1', '/guess-feed2', '/guess-feed3'] },
          },
          fetchFn: mockFetch,
          stopOnFirstMethod: true,
          stopOnFirstResult: true,
          concurrency: 1,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/guess-feed1',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
      expect(fetchedUrls).toEqual([
        'https://example.com/invalid-feed',
        'https://example.com/guess-feed1',
      ])
    })

    it('should report accurate total in onProgress across method groups', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/platform-feed' }],
      }
      const mockFetch = createMockFetch({
        'https://example.com/guess-feed': rss,
      })
      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/guess-feed'] },
          },
          fetchFn: mockFetch,
          stopOnFirstMethod: true,
          concurrency: 1,
          onProgress: (progress) => {
            progressUpdates.push({ ...progress })
          },
        },
      )
      const expected = [
        { tested: 1, total: 2, found: 0, current: 'https://example.com/platform-feed' },
        { tested: 2, total: 2, found: 1, current: 'https://example.com/guess-feed' },
      ]

      expect(progressUpdates).toMatchObject(expected)
    })
  })

  describe('stopOnFirstResult', () => {
    it('should stop on first valid result when stopOnFirstResult is true', async () => {
      let fetchCount = 0
      const mockFetch: FetchFn = (url) => {
        fetchCount++
        return Promise.resolve({
          headers: new Headers(),
          body: rss,
          url,
          status: 200,
        })
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed1', '/feed2', '/feed3', '/feed4', '/feed5'] } },
          fetchFn: mockFetch,
          stopOnFirstResult: true,
          concurrency: 1,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed1',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
      expect(fetchCount).toBe(1)
    })

    it('should return one valid result when candidates are checked at the same time', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/feed1': rss,
        'https://example.com/feed2': rss,
        'https://example.com/feed3': rss,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed1', '/feed2', '/feed3'] } },
          fetchFn: mockFetch,
          stopOnFirstResult: true,
          concurrency: 3,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed1',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return the valid result listed first when a later one finishes sooner', async () => {
      const mockFetch: FetchFn = async (url) => {
        await sleep(url.endsWith('/feed1') ? 10 : 0)

        return { headers: new Headers(), body: rss, url, status: 200 }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed1', '/feed2'] } },
          fetchFn: mockFetch,
          stopOnFirstResult: true,
          concurrency: 2,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed1',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should keep the invalid results beside the one valid result', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/feed1': '<html></html>',
        'https://example.com/feed2': rss,
        'https://example.com/feed3': rss,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed1', '/feed2', '/feed3'] } },
          fetchFn: mockFetch,
          stopOnFirstResult: true,
          includeInvalid: true,
          concurrency: 3,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        { url: 'https://example.com/feed1', isValid: false, method: 'guess' },
        {
          url: 'https://example.com/feed2',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('alternatives', () => {
    it('should stop trying alternatives when first alternative is valid', async () => {
      const fetchedUrls: Array<string> = []
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)
        return Promise.resolve({
          headers: new Headers(),
          body: url === 'https://example.com/feed/' ? rss : '',
          url,
          status: 200,
        })
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: [['/feed/', '/?feed=rss']] } },
          fetchFn: mockFetch,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed/',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
      expect(fetchedUrls).toEqual(['https://example.com/feed/'])
    })

    it('should try second alternative when first alternative is not valid', async () => {
      const fetchedUrls: Array<string> = []
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)
        return Promise.resolve({
          headers: new Headers(),
          body: url === 'https://example.com/?feed=rss' ? rss : '',
          url,
          status: 200,
        })
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: [['/feed/', '/?feed=rss']] } },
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
      ]

      expect(value).toEqual(expected)
      expect(fetchedUrls).toEqual(['https://example.com/feed/', 'https://example.com/?feed=rss'])
    })
  })

  describe('onProgress', () => {
    it('should call onProgress callback with correct updates', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const mockFetch = createMockFetch({
        'https://example.com/feed': rss,
      })

      await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed', '/rss'] } },
          fetchFn: mockFetch,
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )
      const expected = [
        {
          tested: 1,
          total: 2,
          found: 1,
          current: 'https://example.com/feed',
        },
        {
          tested: 2,
          total: 2,
          found: 1,
          current: 'https://example.com/rss',
        },
      ]

      expect(progressUpdates).toMatchObject(expected)
    })

    it('should update progress correctly with additional base URLs', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const mockFetch = createMockFetch({})

      await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: {
            guess: {
              uris: ['/feed'],
              additionalBaseUrls: ['https://www.example.com'],
            },
          },
          fetchFn: mockFetch,
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )
      const expected = {
        tested: 2,
        total: 2,
        found: 0,
        current: 'https://www.example.com/feed',
      }

      expect(progressUpdates.at(-1)).toMatchObject(expected)
    })

    it('should count a candidate with several alternatives as tested once', async () => {
      const progressUpdates: Array<DiscoverProgress> = []

      await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: [['/a', '/b', '/c']] } },
          fetchFn: createMockFetch({}),
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )
      const expected = [
        { tested: 0, total: 1, current: 'https://example.com/a' },
        { tested: 0, total: 1, current: 'https://example.com/b' },
        { tested: 1, total: 1, current: 'https://example.com/c' },
      ]

      expect(progressUpdates).toMatchObject(expected)
    })

    it('should count a candidate as tested when an alternative is valid', async () => {
      const progressUpdates: Array<DiscoverProgress> = []

      await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: [['/a', '/b', '/c']] } },
          fetchFn: createMockFetch({ 'https://example.com/b': rss }),
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )
      const expected = [
        { tested: 0, total: 1, current: 'https://example.com/a' },
        { tested: 1, total: 1, current: 'https://example.com/b' },
      ]

      expect(progressUpdates).toMatchObject(expected)
    })

    it('should pass the method and result of the tested URL', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/videos', hint: { key: 'example:videos', label: 'Videos' } }],
      }

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] } },
          fetchFn: createMockFetch({ 'https://example.com/videos': rss }),
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )
      const expected = [
        {
          method: 'platform',
          result: {
            url: 'https://example.com/videos',
            isValid: true,
            method: 'platform',
            hint: { key: 'example:videos', label: 'Videos' },
          },
        },
      ]

      expect(progressUpdates).toMatchObject(expected)
    })
  })

  describe('onStep', () => {
    it('should report each step of a discovery in order', async () => {
      const steps: Array<DiscoverStep> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/platform-feed' }],
      }

      await discoverFeeds('https://example.com', {
        methods: {
          platform: { handlers: [platformHandler] },
          guess: { uris: ['/feed'] },
        },
        fetchFn: createMockFetch({
          'https://example.com': '<html></html>',
          'https://example.com/feed': rss,
        }),
        onStep: (step) => {
          steps.push(step)
        },
      })
      const expected: Array<DiscoverStep> = [
        { step: 'fetchInput', status: 'start', url: 'https://example.com' },
        { step: 'fetchInput', status: 'end', url: 'https://example.com' },
        { step: 'collect', status: 'start' },
        { step: 'collect', status: 'end' },
        { step: 'validate', status: 'start', method: 'platform', total: 1 },
        { step: 'validate', status: 'end', method: 'platform', total: 1, found: 0 },
        { step: 'validate', status: 'start', method: 'guess', total: 1 },
        { step: 'validate', status: 'end', method: 'guess', total: 1, found: 1 },
      ]

      expect(steps).toEqual(expected)
    })

    it('should report a method with no candidates as a step with a total of zero', async () => {
      const steps: Array<DiscoverStep> = []

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { html: true, guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/feed': rss }),
          onStep: (step) => {
            steps.push(step)
          },
        },
      )
      const expected: Array<DiscoverStep> = [
        { step: 'validate', status: 'start', method: 'html', total: 0 },
        { step: 'validate', status: 'end', method: 'html', total: 0, found: 0 },
      ]

      expect(steps.slice(2, 4)).toEqual(expected)
    })

    it('should report a method past the maxUris limit as a step with a total of zero', async () => {
      const steps: Array<DiscoverStep> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/platform-feed' }],
      }

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/feed'] },
          },
          fetchFn: createMockFetch({ 'https://example.com/platform-feed': rss }),
          maxUris: 1,
          onStep: (step) => {
            steps.push(step)
          },
        },
      )
      const expected: Array<DiscoverStep> = [
        { step: 'validate', status: 'start', method: 'guess', total: 0 },
        { step: 'validate', status: 'end', method: 'guess', total: 0, found: 0 },
      ]

      expect(steps.slice(4, 6)).toEqual(expected)
    })

    it('should not report fetching the input when content is provided', async () => {
      const steps: Array<DiscoverStep> = []

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/feed': rss }),
          onStep: (step) => {
            steps.push(step)
          },
        },
      )

      expect(steps.map((step) => step.step)).toEqual(['collect', 'collect', 'validate', 'validate'])
    })

    it('should report resolving the site URL', async () => {
      const steps: Array<DiscoverStep> = []

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/site': '<html></html>' }),
          resolveSiteUrlFn: () => 'https://example.com/site',
          onStep: (step) => {
            steps.push(step)
          },
        },
      )
      const expected: Array<DiscoverStep> = [
        { step: 'resolveSiteUrl', status: 'start', url: 'https://example.com/site' },
        { step: 'resolveSiteUrl', status: 'end', url: 'https://example.com/site' },
      ]

      expect(steps.slice(0, 2)).toEqual(expected)
    })

    it('should not fetch a site URL of a scheme other than http', async () => {
      const requestedUrls: Array<string> = []
      const mockFetch = createMockFetch({})

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: (url, options) => {
            requestedUrls.push(url)

            return mockFetch(url, options)
          },
          resolveSiteUrlFn: () => 'file:///etc/passwd',
        },
      )

      expect(requestedUrls).toEqual(['https://example.com/feed'])
    })

    it('should not report methods skipped by stopOnFirstMethod', async () => {
      const steps: Array<DiscoverStep> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/platform-feed' }],
      }

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            guess: { uris: ['/feed'] },
          },
          fetchFn: createMockFetch({ 'https://example.com/platform-feed': rss }),
          stopOnFirstMethod: true,
          onStep: (step) => {
            steps.push(step)
          },
        },
      )
      const validatedMethods = steps
        .filter((step) => step.step === 'validate' && step.status === 'start')
        .map((step) => step.method)

      expect(validatedMethods).toEqual(['platform'])
    })
  })

  describe('error handling', () => {
    it('should handle fetch errors gracefully', async () => {
      const mockFetch: FetchFn = () => {
        return Promise.reject(new Error('Network error'))
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
        },
      )

      expect(value).toHaveLength(0)
    })

    it('should include errors when includeInvalid is true', async () => {
      const mockFetch: FetchFn = () => {
        return Promise.reject(new Error('Network error'))
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: false,
          method: 'guess',
          error: expect.any(Error),
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('stream bodies', () => {
    const createStreamFetch = (body: string): FetchFn => {
      return async (url: string) => ({
        headers: new Headers(),
        body: new Response(body).body as ReadableStream<Uint8Array>,
        url,
        status: 200,
      })
    }

    it('should read a stream body of a candidate', async () => {
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createStreamFetch(rss),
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

      expect(value).toEqual(expected)
    })
  })

  describe('failed input fetch', () => {
    it('should skip content-based methods in array format and still run guess', async () => {
      const mockFetch: FetchFn = (url) => {
        if (url === 'https://example.com') {
          return Promise.reject(new Error('Input fetch failed'))
        }

        return createMockFetch({ 'https://example.com/feed': rss })(url)
      }
      const value = await discoverFeeds('https://example.com', {
        methods: ['html', 'headers', 'guess'],
        fetchFn: mockFetch,
      })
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

      expect(value).toEqual(expected)
    })

    it('should skip content-based methods in object format and still run guess', async () => {
      const mockFetch: FetchFn = (url) => {
        if (url === 'https://example.com') {
          return Promise.reject(new Error('Input fetch failed'))
        }

        return createMockFetch({ 'https://example.com/feed': rss })(url)
      }
      const value = await discoverFeeds('https://example.com', {
        methods: { html: true, headers: true, guess: { uris: ['/feed'] } },
        fetchFn: mockFetch,
      })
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

      expect(value).toEqual(expected)
    })

    it('should return no results when only content-based methods are requested', async () => {
      const mockFetch: FetchFn = () => {
        return Promise.reject(new Error('Input fetch failed'))
      }
      const value = await discoverFeeds('https://example.com', {
        methods: ['html', 'headers'],
        fetchFn: mockFetch,
      })

      expect(value).toHaveLength(0)
    })

    it('should report the fetch error once', async () => {
      const messages: Array<string> = []
      const mockFetch: FetchFn = () => {
        return Promise.reject(new Error('Input fetch failed'))
      }

      await discoverFeeds('https://example.com', {
        methods: ['html', 'headers'],
        fetchFn: mockFetch,
        onError: (error, context) => {
          messages.push(`${context.phase}: ${error instanceof Error ? error.message : error}`)
        },
      })
      const expected = ['fetchInput: Input fetch failed']

      expect(messages).toEqual(expected)
    })

    it('should run html on the site page when the input fetch fails and the site fetch works', async () => {
      const sitePage = '<link rel="alternate" type="application/rss+xml" href="/feed">'
      const mockFetch: FetchFn = (url) => {
        if (url === 'https://example.com/feed.xml') {
          return Promise.reject(new Error('Input fetch failed'))
        }

        return createMockFetch({
          'https://example.com/': sitePage,
          'https://example.com/feed': rss,
        })(url)
      }
      const value = await discoverFeeds('https://example.com/feed.xml', {
        methods: ['html'],
        fetchFn: mockFetch,
        resolveSiteUrlFn: () => 'https://example.com/',
      })

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    it('should throw when the input fetch succeeds without headers', () => {
      const page = '<link rel="alternate" type="application/rss+xml" href="/feed">'
      // @ts-expect-error: This is for testing purposes.
      const mockFetch: FetchFn = (url) => {
        return Promise.resolve({ body: page, url, status: 200 })
      }
      const throwing = () => {
        return discoverFeeds('https://example.com', {
          methods: ['html', 'headers'],
          fetchFn: mockFetch,
        })
      }

      expect(throwing()).rejects.toThrow(locales.errors.headersMethodRequiresHeaders)
    })
  })

  describe('requested URL', () => {
    it('should return the feed a handler builds from the requested URL when the fetch ends on another URL', async () => {
      const platformHandler: PlatformHandler = {
        match: (url) => url === 'https://example.com/popular',
        resolve: () => [{ uri: 'https://example.com/popular/feed.xml' }],
      }
      const redirectingFetch: FetchFn = (url) => {
        if (url === 'https://example.com/popular') {
          return Promise.resolve({
            headers: new Headers(),
            body: '<html></html>',
            url: 'https://example.com/login',
            status: 200,
          })
        }

        return createMockFetch({ 'https://example.com/popular/feed.xml': rss })(url)
      }
      const value = await discoverFeeds('https://example.com/popular', {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn: redirectingFetch,
      })
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/popular/feed.xml',
          isValid: true,
          method: 'platform',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return the feed a handler builds from a feed:// URL when the fetch ends on another URL', async () => {
      const platformHandler: PlatformHandler = {
        match: (url) => url === 'https://example.com/popular',
        resolve: () => [{ uri: 'https://example.com/popular/feed.xml' }],
      }
      const redirectingFetch: FetchFn = (url) => {
        if (url === 'https://example.com/popular') {
          return Promise.resolve({
            headers: new Headers(),
            body: '<html></html>',
            url: 'https://example.com/login',
            status: 200,
          })
        }

        return createMockFetch({ 'https://example.com/popular/feed.xml': rss })(url)
      }
      const value = await discoverFeeds('feed://example.com/popular', {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn: redirectingFetch,
      })

      expect(value.map((result) => result.url)).toEqual(['https://example.com/popular/feed.xml'])
    })

    it('should return the feed a handler builds from the site URL when its fetch ends on another URL', async () => {
      const platformHandler: PlatformHandler = {
        match: (url) => url === 'https://example.com/popular',
        resolve: () => [{ uri: 'https://example.com/popular/feed.xml' }],
      }
      const redirectingFetch: FetchFn = (url) => {
        if (url === 'https://example.com/popular') {
          return Promise.resolve({
            headers: new Headers(),
            body: '<html></html>',
            url: 'https://example.com/login',
            status: 200,
          })
        }

        return createMockFetch({
          'https://example.com/page': '<html></html>',
          'https://example.com/popular/feed.xml': rss,
        })(url)
      }
      const value = await discoverFeeds('https://example.com/page', {
        methods: { platform: { handlers: [platformHandler] } },
        fetchFn: redirectingFetch,
        resolveSiteUrlFn: () => 'https://example.com/popular',
      })

      expect(value.map((result) => result.url)).toEqual(['https://example.com/popular/feed.xml'])
    })

    it('should fetch the input URL as the caller repairUrlFn gives it', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const expected = 'https://example.com/blog'

      await discoverFeeds('https://example.com/blog/legacy', {
        methods: ['guess'],
        fetchFn: recordingFetch,
        repairUrlFn: (url) => url.replace('/legacy', ''),
      })
      const [inputUrl] = fetchedUrls

      expect(inputUrl).toBe(expected)
    })

    it('should resolve links against the input object URL as the caller repairUrlFn gives it', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const value = {
        url: 'https://old.example.com/blog',
        content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
      }
      const expected = ['https://example.com/feed.xml']

      await discoverFeeds(value, {
        methods: ['html'],
        fetchFn: recordingFetch,
        repairUrlFn: (url) => url.replace('old.example.com', 'example.com'),
      })

      expect(fetchedUrls).toEqual(expected)
    })

    it('should not fetch the input URL when the caller repairUrlFn returns an empty string', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }

      await discoverFeeds('https://example.com/blog', {
        methods: ['guess'],
        fetchFn: recordingFetch,
        repairUrlFn: () => '',
      })

      expect(fetchedUrls).toHaveLength(0)
    })

    const ownPageLinks = ['#feeds', 'https://example.com', 'https://example.com/#feeds']

    it.each(ownPageLinks)(
      'should not fetch the page of an input object again for "%s"',
      async (link) => {
        const fetchedUrls: Array<string> = []
        const mockFetch = createMockFetch({})
        const recordingFetchFn: FetchFn = (url) => {
          fetchedUrls.push(url)

          return mockFetch(url)
        }

        await discoverFeeds(
          { url: 'https://example.com', content: `<a href="${link}">RSS feed</a>` },
          { methods: ['html'], fetchFn: recordingFetchFn },
        )

        expect(fetchedUrls).toHaveLength(0)
      },
    )

    it('should not fetch the page of an input object again when matchUrlFn returns no URL', async () => {
      const fetchedUrls: Array<string> = []
      const mockFetch = createMockFetch({})
      const recordingFetchFn: FetchFn = (url) => {
        fetchedUrls.push(url)

        return mockFetch(url)
      }

      await discoverFeeds(
        { url: 'https://example.com', content: '<a href="https://example.com">RSS feed</a>' },
        {
          methods: ['html'],
          fetchFn: recordingFetchFn,
          matchUrlFn: (url) => url.replace('https://', ''),
        },
      )

      expect(fetchedUrls).toHaveLength(0)
    })

    it('should return the platform feed an input object names under the URL as typed', async () => {
      const value = await discoverFeeds(
        { url: 'https://Medium.com/feed/@alice' },
        {
          methods: ['platform'],
          fetchFn: async (url) => ({ headers: new Headers(), body: rss, url, status: 200 }),
        },
      )

      expect(value.map((result) => result.url)).toEqual(['https://Medium.com/feed/@alice'])
    })

    const respelledFeeds = [
      'https://Medium.com/feed/@alice',
      'https://medium.com:443/feed/@alice#x',
      'feed://Medium.com/feed/@alice',
      'https://Alice.substack.com/feed',
      'https://GitHub.com/alice/blog/releases.atom',
    ]

    it.each(respelledFeeds)(
      'should fetch the platform feed "%s" once when it answers with a page',
      async (value) => {
        const fetchedUrls: Array<string> = []
        const mockFetch = createPageFetch('<html></html>')
        const recordingFetchFn: FetchFn = (url) => {
          fetchedUrls.push(url)

          return mockFetch(url)
        }

        await discoverFeeds(value, { methods: ['platform'], fetchFn: recordingFetchFn })

        expect(fetchedUrls).toHaveLength(1)
      },
    )

    it('should run a platform handler on the page of an input object only', async () => {
      const handledUrls: Array<string> = []
      const handler: PlatformHandler = {
        match: () => true,
        resolve: (url) => {
          handledUrls.push(url)

          return []
        },
      }

      await discoverFeeds(
        { url: 'https://example.com/a', content: '<html></html>' },
        {
          methods: { platform: { handlers: [handler] } },
          fetchFn: createMockFetch({}),
          resolveUrlFn: (url) => url.replace('https://example.com/', 'https://example.com/p/'),
        },
      )

      expect(handledUrls).toEqual(['https://example.com/p/a'])
    })

    it('should return the feed of an input object under the URL as typed', async () => {
      const value = await discoverFeeds(
        { url: 'https://Example.com/feed.xml', content: rss },
        { methods: ['html'] },
      )

      expect(value.map((result) => result.url)).toEqual(['https://Example.com/feed.xml'])
    })

    it('should resolve no link against the input object URL when the caller repairUrlFn returns an empty string', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const value = {
        url: 'https://example.com/blog',
        content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
      }
      const blankingRepairUrlFn: RepairUrlFn = (url) => {
        if (url === value.url) {
          return ''
        }

        return url
      }

      await discoverFeeds(value, {
        methods: ['html'],
        fetchFn: recordingFetch,
        repairUrlFn: blankingRepairUrlFn,
      })

      expect(fetchedUrls).toHaveLength(0)
    })

    it('should fetch an input URL with no scheme over https by default', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const expected = 'https://example.com/blog'

      await discoverFeeds('example.com/blog', { methods: ['guess'], fetchFn: recordingFetch })
      const [inputUrl] = fetchedUrls

      expect(inputUrl).toBe(expected)
    })

    it('should repair a link under a <base href>', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const markingRepairUrlFn: RepairUrlFn = (url) => url.replace('legacy', 'feed')
      const html = `
        <base href="https://example.com/blog/">
        <link rel="alternate" type="application/rss+xml" href="legacy">
      `
      const expected = ['https://example.com/blog/feed']

      await discoverFeeds(
        { url: 'https://example.com/', content: html },
        { methods: ['html'], fetchFn: recordingFetch, repairUrlFn: markingRepairUrlFn },
      )

      expect(fetchedUrls).toEqual(expected)
    })

    it('should repair a link a platform handler reads', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const markingRepairUrlFn: RepairUrlFn = (url) => url.replace('legacy', 'feed')
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: (_url, context) => [{ uri: context?.readLink?.('/legacy') ?? '' }],
      }
      const expected = ['https://example.com/feed']

      await discoverFeeds(
        { url: 'https://example.com/', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] } },
          fetchFn: recordingFetch,
          repairUrlFn: markingRepairUrlFn,
        },
      )

      expect(fetchedUrls).toEqual(expected)
    })

    it('should repair the page url a platform handler reads', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const markingRepairUrlFn: RepairUrlFn = (url) => url.replace('legacy', 'blog')
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: (url, context) => {
          return [{ uri: `${readPageUrl(url, getReadLink(url, context))}/feed` }]
        },
      }
      const expected = ['https://example.com/blog/feed']

      await discoverFeeds(
        { url: 'https://example.com/legacy', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] } },
          fetchFn: recordingFetch,
          repairUrlFn: markingRepairUrlFn,
        },
      )

      expect(fetchedUrls).toEqual(expected)
    })

    it('should resolve the page url a platform handler compares with its links', async () => {
      const fetchedUrls: Array<string> = []
      const recordingFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({ headers: new Headers(), body: '', url, status: 404 })
      }
      const movingResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        return resolveUrl(url, baseUrl)?.replace('://example.org/', '://example.com/')
      }
      const content = '<img src="https://example.org/blog/media/website/logo.png">'
      const expected = ['https://example.com/blog/feed.xml', 'https://example.com/blog/feed.json']

      await discoverFeeds(
        { url: 'https://example.org/blog/a-post', content },
        {
          methods: { platform: { handlers: [publiiHandler] } },
          fetchFn: recordingFetch,
          resolveUrlFn: movingResolveUrlFn,
        },
      )

      expect(fetchedUrls).toEqual(expected)
    })
  })

  describe('onError', () => {
    it('should call onError when the input fetch fails', async () => {
      const errors: Array<{ error: unknown; phase: string; url?: string }> = []
      const fetchError = new Error('Input fetch failed')
      const mockFetch: FetchFn = () => Promise.reject(fetchError)

      await discoverFeeds('https://example.com', {
        methods: ['guess'],
        fetchFn: mockFetch,
        onError: (error, context) => {
          errors.push({ error, ...context })
        },
      })
      const expected = [{ error: fetchError, phase: 'fetchInput', url: 'https://example.com' }]

      expect(errors).toEqual(expected)
    })

    it('should report a throwing resolveUrlFn and keep discovering', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const html = `
        <a href="http://[malformed">RSS</a>
        <link rel="alternate" type="application/rss+xml" href="/feed.xml">
      `
      const throwingResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        return new URL(url, baseUrl).href
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: ['html'],
          fetchFn: createMockFetch({ 'https://example.com/feed.xml': rss }),
          resolveUrlFn: throwingResolveUrlFn,
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'resolveUrlFn', url: 'http://[malformed' },
      ]

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed.xml'])
      expect(contexts).toEqual(expectedContexts)
    })

    it('should report a throwing matchUrlFn and keep the URL', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const html = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const throwingMatchUrlFn: MatchUrlFn = () => {
        throw new Error('Match failed')
      }

      await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: ['platform', 'html'],
          fetchFn: createMockFetch({ 'https://example.com/feed.xml': rss }),
          matchUrlFn: throwingMatchUrlFn,
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expected: Array<DiscoverErrorContext> = [
        { phase: 'platformHandler', url: 'https://example.com/' },
        { phase: 'platformHandler', url: 'https://example.com/feed.xml' },
      ]

      expect(contexts).toEqual(expect.arrayContaining(expected))
    })

    it('should report a throwing repairUrlFn on the input URL', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const throwingRepairUrlFn: RepairUrlFn = () => {
        throw new Error('Repair failed')
      }

      await discoverFeeds('https://example.com/', {
        methods: ['guess'],
        fetchFn: createMockFetch({}),
        repairUrlFn: throwingRepairUrlFn,
        onError: (_error, context) => {
          contexts.push(context)
        },
      })
      const expected: Array<DiscoverErrorContext> = [
        { phase: 'resolveUrlFn', url: 'https://example.com/' },
      ]

      expect(contexts).toEqual(expect.arrayContaining(expected))
    })

    it('should drop the URL when resolveUrlFn is async', async () => {
      const html = `
        <link rel="alternate" type="application/rss+xml" href="https://example.com/feed.xml">
      `
      // @ts-expect-error: This is for testing purposes.
      const asyncResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        return Promise.resolve(new URL(url, baseUrl).href)
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: ['html'],
          fetchFn: createMockFetch({ 'https://example.com/feed.xml': rss }),
          resolveUrlFn: asyncResolveUrlFn,
        },
      )

      expect(value).toHaveLength(0)
    })

    it('should drop a relative link a custom html resolveUrlFn returns', async () => {
      const html = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const value = await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: { html: { resolveUrlFn: (url) => url } },
          fetchFn: createMockFetch({ 'https://example.com/feed.xml': rss }),
          includeInvalid: true,
        },
      )

      expect(value).toHaveLength(0)
    })

    it('should report an extractFn that throws on the input and keep discovering', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const html = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const throwingExtractFn: DiscoverExtractFn<FeedResult> = ({ url, content }) => {
        if (content === html) {
          throw new Error('Extractor failed')
        }

        return { url, isValid: true, format: 'rss' }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: ['html'],
          fetchFn: createMockFetch({ 'https://example.com/feed.xml': rss }),
          extractFn: throwingExtractFn,
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'extractFn', url: 'https://example.com' },
      ]

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed.xml'])
      expect(contexts).toEqual(expectedContexts)
    })

    const typedPages: Array<DiscoverInput> = [
      'https://Example.com',
      { url: 'https://Example.com', content: '<html></html>' },
    ]

    it.each(typedPages)(
      'should name the input %j as typed when it reports an error',
      async (input) => {
        const contexts: Array<DiscoverErrorContext> = []

        await discoverFeeds(input, {
          methods: ['html'],
          fetchFn: createPageFetch('<html></html>'),
          extractFn: () => {
            throw new Error('Extractor failed')
          },
          onError: (_error, context) => {
            contexts.push(context)
          },
        })
        const expected: Array<DiscoverErrorContext> = [
          { phase: 'extractFn', url: 'https://Example.com' },
        ]

        expect(contexts).toEqual(expected)
      },
    )

    it('should report a throwing resolveSiteUrlFn and keep discovering', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/feed': rss }),
          resolveSiteUrlFn: () => {
            throw new Error('Site resolver failed')
          },
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'resolveSiteUrlFn', url: 'https://example.com' },
      ]

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
      expect(contexts).toEqual(expectedContexts)
    })

    it('should report a throwing onProgress and keep the result', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/feed': rss }),
          onProgress: () => {
            throw new Error('Progress failed')
          },
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'onProgress', url: 'https://example.com/feed' },
      ]

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
      expect(contexts).toEqual(expectedContexts)
    })

    it('should report a throwing onStep and keep discovering', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/feed': rss }),
          onStep: () => {
            throw new Error('Step failed')
          },
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'onStep' },
        { phase: 'onStep' },
        { phase: 'onStep' },
        { phase: 'onStep' },
      ]

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
      expect(contexts).toEqual(expectedContexts)
    })

    it('should report an async onProgress that rejects', async () => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: createMockFetch({ 'https://example.com/feed': rss }),
          onProgress: () => Promise.reject(new Error('Progress failed')),
          onError: (_error, context) => {
            contexts.push(context)
          },
        },
      )
      await Promise.resolve()
      const expectedContexts: Array<DiscoverErrorContext> = [
        { phase: 'onProgress', url: 'https://example.com/feed' },
      ]

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
      expect(contexts).toEqual(expectedContexts)
    })

    it('should keep discovering when onError itself throws', async () => {
      const mockFetch: FetchFn = (url) => {
        if (url === 'https://example.com') {
          return Promise.reject(new Error('Input fetch failed'))
        }

        return createMockFetch({ 'https://example.com/feed': rss })(url)
      }
      const value = await discoverFeeds('https://example.com', {
        methods: { guess: { uris: ['/feed'] } },
        fetchFn: mockFetch,
        onError: () => {
          throw new Error('Broken callback')
        },
      })

      expect(value.map((result) => result.url)).toEqual(['https://example.com/feed'])
    })

    it('should call onError when site URL resolution fails', async () => {
      const errors: Array<{ error: unknown; phase: string; url?: string }> = []
      const fetchError = new Error('Site fetch failed')
      const mockFetch: FetchFn = (url) => {
        if (url === 'https://example.com/site') {
          return Promise.reject(fetchError)
        }

        return Promise.resolve({
          headers: new Headers(),
          body: '',
          url,
          status: 404,
        })
      }

      await discoverFeeds(
        { url: 'https://example.com/feed.xml', content: 'not a feed' },
        {
          methods: ['guess'],
          fetchFn: mockFetch,
          resolveSiteUrlFn: () => 'https://example.com/site',
          onError: (error, context) => {
            errors.push({ error, ...context })
          },
        },
      )
      const expected = [
        { error: fetchError, phase: 'resolveSiteUrl', url: 'https://example.com/site' },
      ]

      expect(errors).toEqual(expected)
    })
  })

  describe('result order', () => {
    it('should return results in the order the candidates were listed, whatever finishes first', async () => {
      const delays: Record<string, number> = { 'https://example.com/feed': 30 }
      const mockFetch: FetchFn = async (url) => {
        await sleep(delays[url] ?? 0)

        return { headers: new Headers(), body: rss, url, status: 200 }
      }

      const results = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris: ['/feed', '/rss'] } }, fetchFn: mockFetch },
      )

      expect(results.map((result) => result.url)).toEqual([
        'https://example.com/feed',
        'https://example.com/rss',
      ])
    })
  })

  describe('pages already read', () => {
    it('should not fetch a link that points back at the input page', async () => {
      const fetchedUrls: Array<string> = []
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: '',
          url,
          status: 404,
        })
      }
      const content = '<html><body><a href="#">RSS</a><a href="#feeds">Feeds</a></body></html>'

      await discoverFeeds(
        { url: 'https://example.com/', content },
        { methods: ['html'], fetchFn: mockFetch },
      )

      expect(fetchedUrls).toHaveLength(0)
    })
  })

  describe('links with a hash', () => {
    it('should spend one candidate on links to one feed that differ only after the hash', async () => {
      const fetchedUrls: Array<string> = []
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: '',
          url,
          status: 404,
        })
      }
      const content = `
        <a href="https://feeds.example.com/index.atom#cb1-1">First line</a>
        <a href="https://feeds.example.com/index.atom#cb1-2">Second line</a>
        <a href="/atom.xml">Atom</a>
      `
      const expected = ['https://feeds.example.com/index.atom', 'https://example.com/atom.xml']

      await discoverFeeds(
        { url: 'https://example.com/', content },
        { methods: ['html'], fetchFn: mockFetch, maxUris: 2 },
      )

      expect(fetchedUrls).toEqual(expected)
    })

    it('should return the address of a feed without the hash of its link', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/index.atom': rss,
        'https://example.com/index.atom#cb1-1': rss,
      })
      const feeds = await discoverFeeds(
        { url: 'https://example.com/', content: '<a href="/index.atom#cb1-1">First line</a>' },
        { methods: ['html'], fetchFn: mockFetch },
      )
      const feedUrls = feeds.map((feed) => feed.url)
      const expected = ['https://example.com/index.atom']

      expect(feedUrls).toEqual(expected)
    })
  })

  describe('maxUris', () => {
    it('should fetch every candidate when maxUris is Infinity', async () => {
      const fetchedUrls: Array<string> = []
      const uris = Array.from({ length: 60 }, (_, index) => `/feed-${index}`)
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: '',
          url,
          status: 404,
        })
      }

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        { methods: { guess: { uris } }, fetchFn: mockFetch, maxUris: Number.POSITIVE_INFINITY },
      )

      expect(fetchedUrls).toHaveLength(60)
    })
  })

  describe('guess onlyIfNoneFound', () => {
    const content =
      '<html><head><link rel="alternate" type="application/rss+xml" href="/linked.xml"></head></html>'
    const linkedUrl = 'https://example.com/linked.xml'
    const guessUrl = 'https://example.com/guess-feed'

    const createCountingFetch = (feedUrls: Array<string>, fetchedUrls: Array<string>): FetchFn => {
      return (url) => {
        fetchedUrls.push(url)

        return Promise.resolve({
          headers: new Headers(),
          body: feedUrls.includes(url) ? rss : '',
          url,
          status: 200,
        })
      }
    }

    it('should not try a guess when an earlier method found a feed', async () => {
      const fetchedUrls: Array<string> = []

      await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([linkedUrl, guessUrl], fetchedUrls),
        },
      )

      expect(fetchedUrls).toEqual([linkedUrl])
    })

    it('should try the guesses when the earlier methods found no valid feed', async () => {
      const fetchedUrls: Array<string> = []
      const value = await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([guessUrl], fetchedUrls),
        },
      )

      expect(fetchedUrls).toEqual([linkedUrl, guessUrl])
      expect(value).toMatchObject([{ url: guessUrl, isValid: true, method: 'guess' }])
    })

    it('should keep every feed of the method that found one', async () => {
      const twoLinks =
        '<html><body><a href="/rss.xml">RSS</a><a href="/atom.xml">Atom</a></body></html>'
      const expected = ['https://example.com/rss.xml', 'https://example.com/atom.xml']
      const value = await discoverFeeds(
        { url: 'https://example.com', content: twoLinks },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([...expected, guessUrl], []),
        },
      )

      expect(value.map((result) => result.url)).toEqual(expected)
    })

    it('should try the guesses when the earlier candidates used up maxUris', async () => {
      const fetchedUrls: Array<string> = []

      await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([], fetchedUrls),
          maxUris: 1,
        },
      )

      expect(fetchedUrls).toEqual([linkedUrl, guessUrl])
    })

    it('should try a guess that a page link past maxUris also names', async () => {
      const fetchedUrls: Array<string> = []
      const twoLinks =
        '<html><body><a href="/linked.xml">RSS</a><a href="/feed">Feed</a></body></html>'
      const expected = [linkedUrl, 'https://example.com/feed']

      await discoverFeeds(
        { url: 'https://example.com', content: twoLinks },
        {
          methods: { html: true, guess: { uris: ['/feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([], fetchedUrls),
          maxUris: 1,
        },
      )

      expect(fetchedUrls).toEqual(expected)
    })

    it('should not try a guess a second time when a page link already named it', async () => {
      const fetchedUrls: Array<string> = []

      await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/linked.xml'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([], fetchedUrls),
        },
      )

      expect(fetchedUrls).toEqual([linkedUrl])
    })

    it('should try at most 50 guesses when maxUris is Infinity', async () => {
      const fetchedUrls: Array<string> = []
      const uris = Array.from({ length: 60 }, (_, index) => `/feed-${index}`)

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris, onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([], fetchedUrls),
          maxUris: Number.POSITIVE_INFINITY,
        },
      )

      expect(fetchedUrls).toHaveLength(50)
    })

    it('should add the guesses to the progress total once they start', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const expected = [
        { tested: 1, total: 1, found: 0, current: linkedUrl },
        { tested: 2, total: 2, found: 1, current: guessUrl },
      ]

      await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([guessUrl], []),
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )

      expect(progressUpdates).toMatchObject(expected)
    })

    it('should leave skipped guesses out of the progress total and the steps', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const steps: Array<DiscoverStep> = []
      const expected = [{ tested: 1, total: 1, found: 1, current: linkedUrl }]

      await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: true } },
          fetchFn: createCountingFetch([linkedUrl], []),
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
          onStep: (step) => {
            steps.push(step)
          },
        },
      )
      const validatedMethods = steps
        .filter((step) => step.step === 'validate' && step.status === 'start')
        .map((step) => step.method)

      expect(progressUpdates).toMatchObject(expected)
      expect(validatedMethods).toEqual(['html'])
    })

    it('should try the guesses beside other methods when the option is off', async () => {
      const fetchedUrls: Array<string> = []

      await discoverFeeds(
        { url: 'https://example.com', content },
        {
          methods: { html: true, guess: { uris: ['/guess-feed'], onlyIfNoneFound: false } },
          fetchFn: createCountingFetch([linkedUrl], fetchedUrls),
        },
      )

      expect(fetchedUrls).toEqual([linkedUrl, guessUrl])
    })
  })

  describe('concurrency', () => {
    it('should respect concurrency limit', async () => {
      let maxConcurrent = 0
      let currentConcurrent = 0
      const mockFetch: FetchFn = async (url) => {
        currentConcurrent++
        maxConcurrent = Math.max(maxConcurrent, currentConcurrent)
        await new Promise((resolve) => {
          return setTimeout(resolve, 50)
        })
        currentConcurrent--
        return {
          headers: new Headers(),
          body: rss,
          url,
          status: 200,
        }
      }

      await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed1', '/feed2', '/feed3', '/feed4', '/feed5'] } },
          fetchFn: mockFetch,
          concurrency: 2,
        },
      )

      expect(maxConcurrent).toBe(2)
    })
  })

  describe('multi-method', () => {
    it('should combine URIs from multiple methods', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/feed': rss,
        'https://example.com/feed.xml': rss,
      })
      const headers = new Headers({
        Link: '</feed.xml>; rel="alternate"; type="application/rss+xml"',
      })
      const value = await discoverFeeds(
        {
          url: 'https://example.com',
          content: '<link rel="alternate" type="application/rss+xml" href="/feed">',
          headers,
        },
        {
          methods: {
            html: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
              anchorUris: [],
              anchorIgnoredUris: [],
              anchorLabels: [],
            },
            headers: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
            },
            guess: { uris: ['/feed', '/rss'] },
          },
          fetchFn: mockFetch,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'html',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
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

      expect(value).toEqual(expected)
    })

    it('should combine URIs from multiple methods with includeInvalid', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/feed': rss,
        'https://example.com/feed.xml': rss,
      })
      const headers = new Headers({
        Link: '</feed.xml>; rel="alternate"; type="application/rss+xml"',
      })
      const value = await discoverFeeds(
        {
          url: 'https://example.com',
          content: '<link rel="alternate" type="application/rss+xml" href="/feed">',
          headers,
        },
        {
          methods: {
            html: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
              anchorUris: [],
              anchorIgnoredUris: [],
              anchorLabels: [],
            },
            headers: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
            },
            guess: { uris: ['/feed', '/rss'] },
          },
          fetchFn: mockFetch,
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'html',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
        {
          url: 'https://example.com/feed.xml',
          isValid: true,
          method: 'headers',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
        {
          url: 'https://example.com/rss',
          isValid: false,
          method: 'guess',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should deduplicate URIs across multiple methods', async () => {
      const mockFetch = createMockFetch({})
      const headers = new Headers({
        Link: '</feed.xml>; rel="alternate"; type="application/rss+xml"',
      })
      const value = await discoverFeeds(
        {
          url: 'https://example.com',
          content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
          headers,
        },
        {
          methods: {
            html: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
              anchorUris: [],
              anchorIgnoredUris: [],
              anchorLabels: [],
            },
            headers: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
            },
          },
          fetchFn: mockFetch,
        },
      )

      expect(value).toHaveLength(0)
    })

    it('should deduplicate URIs across multiple methods with includeInvalid', async () => {
      const mockFetch = createMockFetch({})
      const headers = new Headers({
        Link: '</feed.xml>; rel="alternate"; type="application/rss+xml"',
      })
      const value = await discoverFeeds(
        {
          url: 'https://example.com',
          content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
          headers,
        },
        {
          methods: {
            html: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
              anchorUris: [],
              anchorIgnoredUris: [],
              anchorLabels: [],
            },
            headers: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
            },
          },
          fetchFn: mockFetch,
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed.xml',
          isValid: false,
          method: 'html',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should deduplicate URIs that matchUrlFn gives as one', async () => {
      const mockFetch = createMockFetch({})
      const headers = new Headers({
        Link: '</feed.xml>; rel="alternate"; type="application/rss+xml"',
      })
      const value = await discoverFeeds(
        {
          url: 'https://example.com',
          content: '<link rel="alternate" type="application/rss+xml" href="/feed.xml/">',
          headers,
        },
        {
          methods: {
            html: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
              anchorUris: [],
              anchorIgnoredUris: [],
              anchorLabels: [],
            },
            headers: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
            },
          },
          fetchFn: mockFetch,
          matchUrlFn: (url) => normalizeUrl(url, { stripTrailingSlash: true }),
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed.xml/',
          isValid: false,
          method: 'html',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return one result when several candidates redirect to the same feed', async () => {
      const redirectingFetch: FetchFn = async () => ({
        headers: new Headers(),
        body: rss,
        url: 'https://example.com/feed/',
        status: 200,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed', '/rss', '/index.xml'] } },
          fetchFn: redirectingFetch,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed/',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should return one result when candidates redirect to feeds matchUrlFn gives as one', async () => {
      const redirectingFetch: FetchFn = async (url) => ({
        headers: new Headers(),
        body: rss,
        url: url.endsWith('/rss') ? 'https://example.com/feed//x' : 'https://example.com/feed/x',
        status: 200,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/rss', '/atom'] } },
          fetchFn: redirectingFetch,
          matchUrlFn: collapseSlashRuns,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed//x',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should count a redirect to an already found feed as tested but not found', async () => {
      const progressUpdates: Array<DiscoverProgress> = []
      const redirectingFetch: FetchFn = async () => ({
        headers: new Headers(),
        body: rss,
        url: 'https://example.com/feed/',
        status: 200,
      })

      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed', '/rss'] } },
          fetchFn: redirectingFetch,
          concurrency: 1,
          onProgress: (progress) => {
            progressUpdates.push(progress)
          },
        },
      )
      const expected = {
        tested: 2,
        total: 2,
        found: 1,
      }

      expect(progressUpdates.at(-1)).toMatchObject(expected)
    })

    it('should return one invalid result when several candidates redirect to the same page', async () => {
      const redirectingFetch: FetchFn = async () => ({
        headers: new Headers(),
        body: '<html></html>',
        url: 'https://example.com/',
        status: 200,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/rss', '/atom.xml'] } },
          fetchFn: redirectingFetch,
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/',
          isValid: false,
          method: 'guess',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should keep the earlier candidate when a later one redirecting to the same feed finishes first', async () => {
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [
          { uri: '/feed/', hint: { key: 'posts', label: 'Posts' } },
          { uri: '/feed/comments/', hint: { key: 'comments', label: 'Comments' } },
        ],
      }
      const redirectingFetch: FetchFn = async (url) => {
        if (url === 'https://example.com/feed/') {
          await sleep(10)
        }

        return {
          headers: new Headers(),
          body: rss,
          url: 'https://example.com/feed/',
          status: 200,
        }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] } },
          fetchFn: redirectingFetch,
          concurrency: 2,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed/',
          isValid: true,
          method: 'platform',
          hint: { key: 'posts', label: 'Posts' },
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should keep an earlier method group result over a later group candidate redirecting to the same feed', async () => {
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [
          { uri: '/other/', hint: { key: 'other', label: 'Other' } },
          { uri: '/feed/', hint: { key: 'posts', label: 'Posts' } },
        ],
      }
      const redirectingFetch: FetchFn = async (url) => ({
        headers: new Headers(),
        body: rss,
        url: url === 'https://example.com/other/' ? url : 'https://example.com/feed/',
        status: 200,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] }, guess: { uris: ['/rss'] } },
          fetchFn: redirectingFetch,
          concurrency: 2,
        },
      )
      const expected = {
        method: 'platform',
        hint: { key: 'posts', label: 'Posts' },
      }

      expect(value.find((result) => result.url === 'https://example.com/feed/')).toMatchObject(
        expected,
      )
    })

    it('should keep the earlier candidate invalid result when a later one redirecting to the same page finishes first', async () => {
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [
          { uri: '/feed/', hint: { key: 'posts', label: 'Posts' } },
          { uri: '/feed/comments/', hint: { key: 'comments', label: 'Comments' } },
        ],
      }
      const redirectingFetch: FetchFn = async (url) => {
        if (url === 'https://example.com/feed/') {
          await sleep(10)
        }

        return {
          headers: new Headers(),
          body: '<html></html>',
          url: 'https://example.com/feed/',
          status: 200,
        }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] } },
          fetchFn: redirectingFetch,
          concurrency: 2,
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed/',
          isValid: false,
          method: 'platform',
          hint: { key: 'posts', label: 'Posts' },
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should keep a valid result for a URL that failed earlier', async () => {
      const mockFetch: FetchFn = (url) => {
        if (url === 'https://example.com/feed') {
          throw new Error('Timeout')
        }

        return {
          headers: new Headers(),
          body: rss,
          url: 'https://example.com/feed',
          status: 200,
        }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed', '/rss'] } },
          fetchFn: mockFetch,
          concurrency: 1,
          includeInvalid: true,
        },
      )
      const expected = [
        { url: 'https://example.com/feed', isValid: false },
        { url: 'https://example.com/feed', isValid: true },
      ]

      expect(value).toMatchObject(expected)
    })

    it('should not fetch a page link that a platform entry offers as an alternative', async () => {
      const fetchedUrls: Array<string> = []
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: ['/channel.xml', '/uploads.xml'] }],
      }
      const mockFetch: FetchFn = (url) => {
        fetchedUrls.push(url)

        return createMockFetch({ 'https://example.com/channel.xml': rss })(url)
      }

      await discoverFeeds(
        {
          url: 'https://example.com',
          content: '<link rel="alternate" type="application/rss+xml" href="/channel.xml">',
        },
        {
          methods: {
            platform: { handlers: [platformHandler] },
            html: {
              linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
              anchorUris: [],
              anchorIgnoredUris: [],
              anchorLabels: [],
            },
          },
          fetchFn: mockFetch,
        },
      )

      expect(fetchedUrls).toEqual(['https://example.com/channel.xml'])
    })
  })

  describe('extractFn', () => {
    it('should use custom extractor when provided', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/feed': 'custom feed content',
      })
      const customExtractor: DiscoverExtractFn<FeedResult> = ({ url, content }) => {
        const isValid = content.includes('custom feed')
        if (isValid) {
          return {
            url,
            isValid: true,
            format: 'rss',
          }
        }
        return {
          url,
          isValid: false,
        }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          extractFn: customExtractor,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should preserve additional data from custom extractor', async () => {
      type ExtendedFeedResult = FeedResult & {
        itemCount: number
        lastUpdated: string
      }
      const mockFetch = createMockFetch({
        'https://example.com/feed': 'custom feed with 42 items updated 2024-01-15',
      })
      const customExtractor: DiscoverExtractFn<ExtendedFeedResult> = ({ url, content }) => {
        const isValid = content.includes('custom feed')
        if (isValid) {
          return {
            url,
            isValid: true,
            format: 'rss',
            title: 'Custom Feed',
            itemCount: 42,
            lastUpdated: '2024-01-15',
          }
        }
        return {
          url,
          isValid: false,
        }
      }
      const value = await discoverFeeds<ExtendedFeedResult>(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          extractFn: customExtractor,
        },
      )
      const expected: Array<DiscoverResult<ExtendedFeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Custom Feed',
          itemCount: 42,
          lastUpdated: '2024-01-15',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should handle custom extractor with optional additional fields', async () => {
      type ExtendedFeedResult = FeedResult & {
        itemCount?: number
        author?: string
      }
      const mockFetch = createMockFetch({
        'https://example.com/feed1': 'feed by John',
        'https://example.com/feed2': 'anonymous feed',
      })
      const customExtractor: DiscoverExtractFn<ExtendedFeedResult> = ({ url, content }) => {
        const hasAuthor = content.includes('by John')
        return {
          url,
          isValid: true,
          format: 'rss',
          author: hasAuthor ? 'John' : undefined,
        }
      }
      const value = await discoverFeeds<ExtendedFeedResult>(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed1', '/feed2'] } },
          fetchFn: mockFetch,
          extractFn: customExtractor,
        },
      )
      const expected: Array<DiscoverResult<ExtendedFeedResult>> = [
        {
          url: 'https://example.com/feed1',
          isValid: true,
          method: 'guess',
          format: 'rss',
          author: 'John',
        },
        {
          url: 'https://example.com/feed2',
          isValid: true,
          method: 'guess',
          format: 'rss',
          author: undefined,
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should handle custom extractor returning error with additional context', async () => {
      const mockFetch = createMockFetch({
        'https://example.com/feed': 'invalid content',
      })
      const customExtractor: DiscoverExtractFn<FeedResult> = ({ url }) => {
        return {
          url,
          isValid: false,
          error: { code: 'PARSE_ERROR', message: 'Failed to parse feed' },
        }
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          extractFn: customExtractor,
          includeInvalid: true,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: false,
          method: 'guess',
          error: { code: 'PARSE_ERROR', message: 'Failed to parse feed' },
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should handle custom extractor that uses headers', async () => {
      type ExtendedFeedResult = FeedResult & {
        etag?: string
      }
      const mockFetch: FetchFn = (url) => {
        return Promise.resolve({
          headers: new Headers({ etag: '"abc123"' }),
          body: '<rss><channel><title>Test</title></channel></rss>',
          url,
          status: 200,
        })
      }
      const customExtractor: DiscoverExtractFn<ExtendedFeedResult> = ({
        url,
        content,
        headers,
      }) => {
        if (content.includes('<rss>')) {
          return {
            url,
            isValid: true,
            format: 'rss',
            etag: headers?.get('etag') ?? undefined,
          }
        }
        return { url, isValid: false }
      }
      const value = await discoverFeeds<ExtendedFeedResult>(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          extractFn: customExtractor,
        },
      )
      const expected: Array<DiscoverResult<ExtendedFeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          etag: '"abc123"',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('resolveUrlFn', () => {
    it('should keep discovering when resolveUrlFn throws on a malformed link', async () => {
      const html = `
        <a href="http://[malformed">RSS</a>
        <link rel="alternate" type="application/rss+xml" href="/feed.xml">
      `
      const mockFetch = createMockFetch({
        'https://example.com/feed.xml': rss,
      })
      const throwingResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        return new URL(url, baseUrl).href
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: ['html'],
          fetchFn: mockFetch,
          resolveUrlFn: throwingResolveUrlFn,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed.xml',
          isValid: true,
          method: 'html',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should use custom resolveUrlFn to transform discovered URIs', async () => {
      const mockFetch = createMockFetch({
        'https://custom.example.com/feed': rss,
      })
      const customResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
        const fullUrl = baseUrl ? new URL(url, baseUrl).href : url
        return fullUrl.replace('://example.com', '://custom.example.com')
      }
      const value = await discoverFeeds(
        { url: 'https://example.com' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          resolveUrlFn: customResolveUrlFn,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://custom.example.com/feed',
          isValid: true,
          method: 'guess',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://custom.example.com/',
        },
      ]

      expect(value).toEqual(expected)
    })

    it('should use custom resolveUrlFn for HTML discovered links', async () => {
      const html = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const mockFetch = createMockFetch({
        'https://cdn.example.com/feed.xml': rss,
      })
      const customResolveUrlFn: ResolveUrlFn = (url) => {
        return url.startsWith('/') ? `https://cdn.example.com${url}` : url
      }
      const value = await discoverFeeds(
        { url: 'https://example.com', content: html },
        {
          methods: ['html'],
          fetchFn: mockFetch,
          resolveUrlFn: customResolveUrlFn,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://cdn.example.com/feed.xml',
          isValid: true,
          method: 'html',
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('hint preservation', () => {
    it('should preserve hint from platform handler in result', async () => {
      const platformHandler: PlatformHandler = {
        match: () => true,
        resolve: () => [{ uri: '/feed', hint: { key: 'test', label: 'Test' } }],
      }
      const mockFetch = createMockFetch({
        'https://example.com/feed': rss,
      })
      const value = await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { platform: { handlers: [platformHandler] } },
          fetchFn: mockFetch,
        },
      )
      const expected: Array<DiscoverResult<FeedResult>> = [
        {
          url: 'https://example.com/feed',
          isValid: true,
          method: 'platform',
          hint: { key: 'test', label: 'Test' },
          format: 'rss',
          title: 'Test RSS',
          description: 'Test feed',
          siteUrl: 'https://example.com',
        },
      ]

      expect(value).toEqual(expected)
    })
  })

  describe('empty methods', () => {
    it('should return empty array for empty methods config', async () => {
      const value = await discoverFeeds({ url: 'https://example.com' }, { methods: [] })

      expect(value).toHaveLength(0)
    })
  })

  describe('method validation', () => {
    it('should throw error when html method requested without content', () => {
      const throwing = () => discoverFeeds({ url: 'https://example.com' }, { methods: ['html'] })

      expect(throwing()).rejects.toThrow(locales.errors.htmlMethodRequiresContent)
    })

    it('should throw error when headers method requested without headers', () => {
      const throwing = () => discoverFeeds({ url: 'https://example.com' }, { methods: ['headers'] })

      expect(throwing()).rejects.toThrow(locales.errors.headersMethodRequiresHeaders)
    })

    const refusedUrls = ['', 'alice@example.com', undefined as never]

    it.each(refusedUrls)(
      'should read only the full links of an input object with the url "%s"',
      async (url) => {
        const contexts: Array<DiscoverErrorContext> = []
        const content = '<a href="/rss">RSS</a><a href="https://example.com/feed.xml">RSS</a>'
        const value = await discoverFeeds(
          { url, content },
          {
            methods: ['platform', 'html', 'guess'],
            fetchFn: createMockFetch({ 'https://example.com/feed.xml': rss }),
            includeInvalid: true,
            onError: (_error, context) => {
              contexts.push(context)
            },
          },
        )
        const expected: Array<DiscoverErrorContext> = [{ phase: 'fetchInput', url: url ?? '' }]

        expect(value.map((result) => result.url)).toEqual(['https://example.com/feed.xml'])
        expect(contexts).toEqual(expected)
      },
    )
  })

  describe('extractFn receives status and headers', () => {
    it('should pass status and headers to extractFn during validation', async () => {
      let receivedStatus: number | undefined
      let receivedHeaders: Headers | undefined
      const responseHeaders = new Headers({ 'content-type': 'application/rss+xml' })
      const customExtractor: DiscoverExtractFn<FeedResult> = ({ url, status, headers }) => {
        if (status !== undefined) {
          receivedStatus = status
          receivedHeaders = headers

          return { url, isValid: true, format: 'rss' }
        }

        return { url, isValid: false }
      }
      const mockFetch: FetchFn = (url: string) => {
        return Promise.resolve({
          headers: responseHeaders,
          body: rss,
          url,
          status: 200,
        })
      }
      await discoverFeeds(
        { url: 'https://example.com', content: '<html></html>' },
        {
          methods: { guess: { uris: ['/feed'] } },
          fetchFn: mockFetch,
          extractFn: customExtractor,
        },
      )

      expect(receivedStatus).toBe(200)
      expect(receivedHeaders).toBe(responseHeaders)
    })

    it('should pass headers to extractFn during initial content check', async () => {
      let receivedHeaders: Headers | undefined
      const customExtractor: DiscoverExtractFn<FeedResult> = ({ url, headers }) => {
        receivedHeaders = headers

        return { url, isValid: true, format: 'rss' }
      }
      const inputHeaders = new Headers({ 'content-type': 'application/rss+xml' })
      await discoverFeeds(
        { url: 'https://example.com', content: rss, headers: inputHeaders },
        {
          methods: ['html'],
          extractFn: customExtractor,
        },
      )

      expect(receivedHeaders).toBe(inputHeaders)
    })

    it('should reject a fetched input that answers with a non-2xx status', async () => {
      const mockFetch: FetchFn = (url) => {
        return Promise.resolve({
          headers: new Headers(),
          body: rss,
          url,
          status: 404,
        })
      }
      const value = await discoverFeeds('https://example.com/feed.xml', {
        methods: ['html'],
        fetchFn: mockFetch,
      })

      expect(value).toHaveLength(0)
    })

    it('should reject an input object that carries a non-2xx status', async () => {
      const value = await discoverFeeds(
        { url: 'https://example.com/feed.xml', content: rss, status: 404 },
        { methods: ['html'], fetchFn: createMockFetch({}) },
      )

      expect(value).toHaveLength(0)
    })
  })

  describe.todo('resolveSiteUrlFn', () => {
    it.todo('should fetch resolved site URL and run html method against site content', () => {
      // Pass resolveSiteUrlFn returning a site URL for feed-like input, with fetchFn serving HTML
      // containing a feed link for that site URL.
      // Expected: the html method discovers URIs from the fetched site content, not the feed
      // content.
    })

    it.todo('should fall back to source input when site fetch throws', () => {
      // Pass resolveSiteUrlFn returning a site URL while fetchFn rejects for that URL.
      // Expected: discovery continues using the original input content without throwing.
    })
  })

  describe('default concurrency', () => {
    it.todo('should process at most three URIs at once when concurrency is not specified', () => {
      // Run discoverFeeds with five guess URIs, a fetchFn that tracks concurrent calls, and no
      // concurrency option. Expected: maximum observed concurrency is 3 (the default).
    })
  })
})

describe('discoverFeeds with non-http URLs', () => {
  it('should find the feeds a saved page links to without throwing', async () => {
    const content = `
      <link
        rel="alternate"
        type="application/rss+xml"
        href="https://example.com/feed.xml"
      >
    `
    const mockFetch = createMockFetch({ 'https://example.com/feed.xml': rss })
    const value = await discoverFeeds(
      { url: 'file:///Users/alice/saved.html', content },
      { methods: ['html', 'guess'], fetchFn: mockFetch },
    )

    expect(value).toMatchObject([
      {
        url: 'https://example.com/feed.xml',
        isValid: true,
      },
    ])
  })

  it('should not fetch javascript and mailto links', async () => {
    const content = `
      <a href="javascript:subscribe()">RSS feed</a>
      <a href="mailto:rss@example.com">Subscribe via RSS</a>
    `
    const fetchedUrls: Array<string> = []
    const fetchFn: FetchFn = (url) => {
      fetchedUrls.push(url)

      return { headers: new Headers(), body: '', url, status: 404 }
    }

    await discoverFeeds({ url: 'https://example.com/', content }, { methods: ['html'], fetchFn })

    expect(fetchedUrls).toHaveLength(0)
  })
})
