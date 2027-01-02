import { describe, expect, it } from 'bun:test'
import { normalizeUrl, type ResolveUrlFn, resolveUrl, trimUrlValues } from 'trousse'
import { plurk } from 'urlatlas'
import type {
  DiscoverEnrichFn,
  DiscoverErrorContext,
  DiscoverOnErrorFn,
  DiscoverRef,
  DiscoverUriEntry,
  DiscoverUriHint,
  FetchFn,
} from '../../types.js'
import { withHintLabels } from './feeds.js'
import { discoverUrisFromPlatform } from './index.js'
import type { PlatformHandler, PlatformMethodOptions } from './types.js'

const samePageUrls = [
  'https://example.com/page?a=1&b=2',
  'http://example.com/page?a=1&b=2',
  'https://www.example.com/page?a=1&b=2',
  'https://example.com/page/?a=1&b=2',
  'https://example.com/page?a=1&b=2#top',
  'https://example.com/page?b=2&a=1',
  'https://EXAMPLE.com/page?a=1&b=2',
  'https://example.com:443/page?a=1&b=2',
  'https://user:pw@example.com/page?a=1&b=2',
  'https://example.com/p%61ge?a=1&b=2',
]

const claimedFeeds = withHintLabels(plurk.feeds)

const claimedFeedCases: Array<[string, DiscoverUriEntry]> = [
  [
    'https://www.plurk.com/alice.xml',
    {
      uri: 'https://www.plurk.com/alice.xml',
      hint: { key: 'plurk:plurks', label: 'Plurks' },
    },
  ],
  [
    'https://www.plurk.com/p/3a7f2k.xml',
    {
      uri: 'https://www.plurk.com/p/3a7f2k.xml',
      hint: { key: 'plurk:responses', label: 'Responses' },
    },
  ],
]

describe('discoverUrisFromPlatform', () => {
  it('should return URIs when handler matches', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should hand the handler the page url as repairUrlFn gives it', async () => {
    const handler: PlatformHandler = {
      match: (url) => url === 'https://example.com/blog',
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options: PlatformMethodOptions = {
      baseUrl: 'https://example.com/weblog',
      handlers: [handler],
      repairUrlFn: (url) => url.replace('/weblog', '/blog'),
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should return the URL as given with its hint when a handler claims it as its feed', async () => {
    const handler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
      getFeedHint: (url) => {
        if (!url.endsWith('.xml')) {
          return
        }

        return { key: 'youtube:videos', label: 'Videos' }
      },
    }
    const options = {
      baseUrl: 'http://Example.com/alice.xml',
      handlers: [handler],
    }
    const expected = [
      { uri: 'http://Example.com/alice.xml', hint: { key: 'youtube:videos', label: 'Videos' } },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it.each(claimedFeedCases)(
    'should return the hint of the feed table row that claims %s',
    async (value, expected) => {
      const handler: PlatformHandler = {
        match: () => false,
        resolve: () => [],
        getFeedHint: claimedFeeds.getFeedHint,
      }
      const options = {
        baseUrl: value,
        handlers: [handler],
      }

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual([expected])
    },
  )

  it('should ask every handler for its feed before any match', async () => {
    const pageHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/alice.xml/feed.xml' }],
    }
    const feedHandler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
      getFeedHint: () => ({ key: 'youtube:videos', label: 'Videos' }),
    }
    const options = {
      baseUrl: 'https://example.com/alice.xml',
      handlers: [pageHandler, feedHandler],
    }
    const expected = [
      { uri: 'https://example.com/alice.xml', hint: { key: 'youtube:videos', label: 'Videos' } },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should move on when a getFeedHint throws', async () => {
    const throwingHandler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
      getFeedHint: () => {
        throw new Error('Unexpected input')
      },
    }
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [throwingHandler, handler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should return empty array when no handler matches', async () => {
    const handler: PlatformHandler = {
      match: () => false,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toHaveLength(0)
  })

  it('should return empty array for a page without an http origin', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'foo://example.com',
      handlers: [handler],
    }

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toHaveLength(0)
  })

  it('should return empty array when handlers array is empty', async () => {
    const options = {
      baseUrl: 'https://example.com',
      handlers: [],
    }

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toHaveLength(0)
  })

  it('should continue to next handler if first handler throws', async () => {
    const throwingHandler: PlatformHandler = {
      match: () => {
        throw new Error('Handler error')
      },
      resolve: () => [],
    }
    const workingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [throwingHandler, workingHandler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should continue to next handler if resolve throws', async () => {
    const throwingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => {
        throw new Error('Resolve error')
      },
    }
    const workingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [throwingHandler, workingHandler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should pass html content to handler resolve method', async () => {
    let receivedHtml = ''
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (_url, { content } = {}) => {
        receivedHtml = content ?? ''

        return []
      },
    }
    const html = '<html><body>Test</body></html>'
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(html, undefined, options)

    expect(receivedHtml).toBe(html)
  })

  it('should read page links against the page <base href>', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (_url, { readLink } = {}) => [{ uri: readLink?.('feed.xml') ?? '' }],
    }
    const value = '<head><base href="https://example.com/blog/"></head>'
    const options = {
      baseUrl: 'https://example.com/blog/2024/post',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/blog/feed.xml' }]

    expect(await discoverUrisFromPlatform(value, undefined, options)).toEqual(expected)
  })

  it('should read page links against the page url when the hooks refuse its <base href>', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (_url, { readLink } = {}) => [{ uri: readLink?.('feed.xml') ?? '' }],
    }
    const refuseBaseFn: ResolveUrlFn = (url, base) => {
      return url === '/archive/' ? undefined : resolveUrl(url, base)
    }
    const value = '<head><base href="/archive/"></head>'
    const options = {
      baseUrl: 'https://example.com/blog/post',
      handlers: [handler],
      resolveUrlFn: refuseBaseFn,
    }
    const expected = [{ uri: 'https://example.com/blog/feed.xml' }]

    expect(await discoverUrisFromPlatform(value, undefined, options)).toEqual(expected)
  })

  it('should pass baseUrl to handler match and resolve methods', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(`match:${url}`)

        return true
      },
      resolve: (url) => {
        receivedUrls.push(`resolve:${url}`)

        return []
      },
    }
    const options = {
      baseUrl: 'https://example.com/page',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)
    const expected = ['match:https://example.com/page', 'resolve:https://example.com/page']

    expect(receivedUrls).toEqual(expected)
  })

  it('should pass handlers the page URL as it arrived without a matchUrlFn', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(`match:${url}`)

        return true
      },
      resolve: (url) => {
        receivedUrls.push(`resolve:${url}`)

        return []
      },
    }
    const options = {
      baseUrl: 'https://example.com/r//programming///hot',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)
    const expected = [
      'match:https://example.com/r//programming///hot',
      'resolve:https://example.com/r//programming///hot',
    ]

    expect(receivedUrls).toEqual(expected)
  })

  it('should match a page by the URL a custom matchUrlFn gives and resolve it as given', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(`match:${url}`)

        return true
      },
      resolve: (url) => {
        receivedUrls.push(`resolve:${url}`)

        return []
      },
    }
    const options = {
      baseUrl: 'https://example.com/r//programming///hot',
      handlers: [handler],
      matchUrlFn: (url: string) => trimUrlValues(normalizeUrl(url, { collapseSlashes: true })),
    }

    await discoverUrisFromPlatform(undefined, undefined, options)
    const expected = [
      'match:https://example.com/r/programming/hot',
      'resolve:https://example.com/r//programming///hot',
    ]

    expect(receivedUrls).toEqual(expected)
  })

  it('should match a link wrapper page by its own URL', async () => {
    const handler: PlatformHandler = {
      match: (url) => new URL(url).hostname === 'example.com',
      resolve: (url) => [{ uri: new URL('/feed', url).href }],
    }
    const options = {
      baseUrl: 'https://proxy.example.org/?url=https%3A%2F%2Fexample.com%2Fblog',
      handlers: [handler],
      matchUrlFn: (url: string) => new URL(url).searchParams.get('url') ?? url,
    }

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toHaveLength(0)
  })

  it('should try the requested URL when the page it ended on names it in its own URL', async () => {
    const handler: PlatformHandler = {
      match: (url) => new URL(url).pathname.startsWith('/@'),
      resolve: (url) => {
        const { pathname } = new URL(url)

        return pathname.startsWith('/@') ? [{ uri: `${url}/feed` }] : []
      },
    }
    const options = {
      baseUrl: 'https://example.com/sign-in?redirectUrl=https%3A%2F%2Fexample.com%2F%40alice',
      requestedUrl: 'https://example.com/@alice',
      handlers: [handler],
      matchUrlFn: (url: string) => new URL(url).searchParams.get('redirectUrl') ?? url,
    }
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://example.com/@alice/feed' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should not build feeds on the host of a requested link wrapper', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url) => {
        const { hostname } = new URL(url)

        return hostname === 'proxy.example.org' ? [{ uri: `https://${hostname}/feed` }] : []
      },
    }
    const options = {
      baseUrl: 'https://example.com/blog/moved',
      requestedUrl: 'https://proxy.example.org/?url=https%3A%2F%2Fexample.com%2Fblog',
      handlers: [handler],
      matchUrlFn: (url: string) => new URL(url).searchParams.get('url') ?? url,
    }

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toHaveLength(0)
  })

  it('should try a requested URL whose host matchUrlFn maps to another one', async () => {
    const handler: PlatformHandler = {
      match: (url) => new URL(url).pathname.startsWith('/@'),
      resolve: (url) => [{ uri: `${url}/feed` }],
    }
    const options = {
      baseUrl: 'https://m.example.com/sign-in',
      requestedUrl: 'https://m.example.com/@alice',
      handlers: [handler],
      matchUrlFn: (url: string) => url.replace('//m.', '//www.'),
    }
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://m.example.com/@alice/feed' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should read a page once when it was requested under another spelling of its URL', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url) => {
        receivedUrls.push(url)

        return []
      },
    }
    const options = {
      baseUrl: 'https://example.com/blog/post',
      requestedUrl: 'https://example.com/blog//post',
      handlers: [handler],
      matchUrlFn: (url: string) => url.replaceAll('blog//', 'blog/'),
    }
    const expected = ['https://example.com/blog/post']

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(expected)
  })

  it('should read page links against the fetched URL, not the one matchUrlFn gives', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (_url, context) => {
        return [{ uri: context?.readLink?.('feed') ?? '' }]
      },
    }
    const options = {
      baseUrl: 'https://example.com/a//b/',
      handlers: [handler],
      matchUrlFn: (url: string) => normalizeUrl(url, { collapseSlashes: true }),
    }
    const entries = await discoverUrisFromPlatform(undefined, undefined, options)
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://example.com/a//b/feed' }]

    expect(entries).toEqual(expected)
  })

  it('should report a matchUrlFn throw to onError with the page URL', async () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Match URL error')
    const handler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
    }
    const onError: DiscoverOnErrorFn = (error, context) => {
      reported.push([error, context])
    }
    const options = {
      baseUrl: 'https://example.com/r/programming',
      handlers: [handler],
      matchUrlFn: () => {
        throw error
      },
    }
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [error, { phase: 'platformHandler', url: 'https://example.com/r/programming' }],
    ]

    await discoverUrisFromPlatform(undefined, undefined, options, undefined, onError)

    expect(reported).toEqual(expected)
  })

  it('should pass handlers the page URL as it arrived when matchUrlFn throws', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/r//programming',
      handlers: [handler],
      matchUrlFn: () => {
        throw new Error('Match URL error')
      },
    }
    const expected = ['https://example.com/r//programming']

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(expected)
  })

  it('should claim a feed by the URL a custom matchUrlFn gives', async () => {
    const hint: DiscoverUriHint = {
      key: 'example:posts',
      label: 'Posts',
    }
    const handler: PlatformHandler = {
      match: () => false,
      resolve: () => [],
      getFeedHint: (url) => {
        if (url !== 'https://example.com/feed.xml') {
          return
        }

        return hint
      },
    }
    const options = {
      baseUrl: 'https://proxy.example.org/?url=https%3A%2F%2Fexample.com%2Ffeed.xml',
      handlers: [handler],
      matchUrlFn: (url: string) => new URL(url).searchParams.get('url') ?? url,
    }
    const expected: Array<DiscoverUriEntry> = [
      {
        uri: 'https://proxy.example.org/?url=https%3A%2F%2Fexample.com%2Ffeed.xml',
        hint,
      },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should pass handlers a padded path segment as it arrived without a matchUrlFn', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/photos/name%20/',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)
    const expected = ['https://example.com/photos/name%20/']

    expect(receivedUrls).toEqual(expected)
  })

  it('should trim a padded path segment when matchUrlFn trims URL values', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/photos/name%20/',
      handlers: [handler],
      matchUrlFn: (url: string) => trimUrlValues(normalizeUrl(url, { collapseSlashes: true })),
    }

    await discoverUrisFromPlatform(undefined, undefined, options)
    const expected = ['https://example.com/photos/name/']

    expect(receivedUrls).toEqual(expected)
  })

  it('should pass headers to handler match and resolve methods', async () => {
    const receivedHeaders: Array<Headers | undefined> = []
    const handler: PlatformHandler = {
      match: (_url, { headers } = {}) => {
        receivedHeaders.push(headers)

        return true
      },
      resolve: (_url, { headers } = {}) => {
        receivedHeaders.push(headers)

        return []
      },
    }
    const headers = new Headers({ 'content-type': 'text/html' })
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, headers, options)

    // The first call asks whether the handler takes the URL alone.
    expect(receivedHeaders).toEqual([undefined, headers, headers])
  })

  it('should take the headers, fetchFn and onError in the options', async () => {
    const reported: Array<unknown> = []
    const error = new Error('Handler error')
    const headers = new Headers({ 'x-user': 'alice' })
    const throwingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => {
        throw error
      },
    }
    const handler: PlatformHandler = {
      match: (_url, context) => context?.content === '<html></html>',
      resolve: async (_url, context) => {
        const response = await context?.fetchFn?.('https://example.com/api')

        return [{ uri: `${response?.url}/${context?.headers?.get('x-user')}` }]
      },
    }
    const value = await discoverUrisFromPlatform('<html></html>', {
      baseUrl: 'https://example.com',
      handlers: [throwingHandler, handler],
      headers,
      fetchFn: (url) => ({ url, body: '', headers: new Headers(), status: 200 }),
      onError: (error) => {
        reported.push(error)
      },
    })
    const expected = [{ uri: 'https://example.com/api/alice' }]

    expect(value).toEqual(expected)
    expect(reported).toEqual([error])
  })

  it('should make the requests of a handler through fetchFn', async () => {
    const fetchedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: () => true,
      resolve: async (_url, { fetchFn } = {}) => {
        await fetchFn?.('https://example.com/api')

        return []
      },
    }
    const fetchFn: FetchFn = (url) => {
      fetchedUrls.push(url)

      return { url, body: '', headers: new Headers(), status: 200 }
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }
    const expected = ['https://example.com/api']

    await discoverUrisFromPlatform(undefined, undefined, options, fetchFn)

    expect(fetchedUrls).toEqual(expected)
  })

  it('should use first matching handler when multiple handlers match', async () => {
    const firstHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/first.xml' }],
    }
    const secondHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/second.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [firstHandler, secondHandler],
    }
    const expected = [{ uri: 'https://example.com/first.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should not call resolve on non-matching handlers', async () => {
    let secondResolvedCalled = false
    const firstHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/first.xml' }],
    }
    const secondHandler: PlatformHandler = {
      match: () => true,
      resolve: () => {
        secondResolvedCalled = true

        return [{ uri: 'https://example.com/second.xml' }]
      },
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [firstHandler, secondHandler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(secondResolvedCalled).toBe(false)
  })

  it('should continue to next handler if a matching handler resolves nothing', async () => {
    const emptyHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [],
    }
    const workingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [emptyHandler, workingHandler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should continue to next handler if a matching handler builds no feed', async () => {
    const unbuiltHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [undefined],
    }
    const workingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [unbuiltHandler, workingHandler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should drop a feed the handler built no URL for', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [undefined, { uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should continue to next handler if async resolve rejects', async () => {
    const throwingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => Promise.reject(new Error('Async resolve error')),
    }
    const workingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [throwingHandler, workingHandler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should try a handler that takes the URL alone before one that needs a marker', async () => {
    const markerHandler: PlatformHandler = {
      match: (_url, { content } = {}) => content !== undefined,
      resolve: () => [{ uri: 'https://example.com/marker.xml' }],
    }
    const urlHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/url.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [markerHandler, urlHandler],
    }
    const expected = [{ uri: 'https://example.com/url.xml' }]

    expect(await discoverUrisFromPlatform('<html></html>', undefined, options)).toEqual(expected)
  })

  it('should keep a handler whose match throws on the URL alone among the marker ones', async () => {
    const handler: PlatformHandler = {
      match: (_url, { content } = {}) => {
        if (content === undefined) {
          throw new Error('No content')
        }

        return true
      },
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform('<html></html>', undefined, options)).toEqual(expected)
  })

  it('should keep the provided order among handlers that need a marker', async () => {
    const firstHandler: PlatformHandler = {
      match: (_url, { content } = {}) => content !== undefined,
      resolve: () => [{ uri: 'https://example.com/first.xml' }],
    }
    const secondHandler: PlatformHandler = {
      match: (_url, { content } = {}) => content !== undefined,
      resolve: () => [{ uri: 'https://example.com/second.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [firstHandler, secondHandler],
    }
    const expected = [{ uri: 'https://example.com/first.xml' }]

    expect(await discoverUrisFromPlatform('<html></html>', undefined, options)).toEqual(expected)
  })

  it('should check handlers in provided order', async () => {
    const callOrder: Array<string> = []
    const firstHandler: PlatformHandler = {
      match: () => {
        callOrder.push('first')

        return false
      },
      resolve: () => [],
    }
    const secondHandler: PlatformHandler = {
      match: () => {
        callOrder.push('second')

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [firstHandler, secondHandler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(callOrder).toEqual(['first', 'second'])
  })

  it('should append URIs from enrichFn after the handler URIs', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [
        { uri: 'https://example.com/avatar.png' },
        { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
      ],
    }
    const enrichFn: DiscoverEnrichFn = () => ['https://cdn.example.com/alice.png']
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }
    const expected = [
      { uri: 'https://example.com/avatar.png' },
      { uri: 'https://cdn.example.com/alice.png' },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should label a URI from enrichFn with the hint of the handler that claims it', async () => {
    const hint: DiscoverUriHint = {
      key: 'example:podcast',
      label: 'Podcast',
    }
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ platform: 'example', id: 'alice', url: 'https://example.com/' }],
      getFeedHint: (url) => {
        if (url === 'https://feeds.example.com/alice') {
          return hint
        }
      },
    }
    const enrichFn: DiscoverEnrichFn = () => ['https://feeds.example.com/alice']
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://feeds.example.com/alice', hint }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should call enrichFn once per ref', async () => {
    const receivedRefs: Array<DiscoverRef> = []
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [
        { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
        { platform: 'example', id: 'bob', url: 'https://example.com/@bob' },
      ],
    }
    const enrichFn: DiscoverEnrichFn = (ref) => {
      receivedRefs.push(ref)

      return []
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }
    const expected = [
      { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
      { platform: 'example', id: 'bob', url: 'https://example.com/@bob' },
    ]

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedRefs).toEqual(expected)
  })

  it('should drop refs when enrichFn is not provided', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [
        { uri: 'https://example.com/avatar.png' },
        { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
      ],
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/avatar.png' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should try the next handler when enrichFn is not provided and the first returns only a ref', async () => {
    const refHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ platform: 'example', id: 'blog', url: 'https://blog.example.com/' }],
    }
    const uriHandler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://blog.example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://blog.example.com/',
      handlers: [refHandler, uriHandler],
    }
    const expected: Array<DiscoverUriEntry> = [{ uri: 'https://blog.example.com/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should not call enrichFn when the handler returns no refs', async () => {
    let isEnrichCalled = false
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ uri: 'https://example.com/avatar.png' }],
    }
    const enrichFn: DiscoverEnrichFn = () => {
      isEnrichCalled = true

      return []
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(isEnrichCalled).toBe(false)
  })

  it('should skip refs that enrichFn found nothing for', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [
        { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
        { platform: 'example', id: 'bob', url: 'https://example.com/@bob' },
      ],
    }
    const enrichFn: DiscoverEnrichFn = (ref) => {
      if (ref.id !== 'bob') {
        return
      }

      return ['https://cdn.example.com/bob.png']
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }
    const expected = [{ uri: 'https://cdn.example.com/bob.png' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should keep the handler URIs when enrichFn throws', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [
        { uri: 'https://example.com/avatar.png' },
        { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
      ],
    }
    const enrichFn: DiscoverEnrichFn = () => {
      throw new Error('Enrich error')
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }
    const expected = [{ uri: 'https://example.com/avatar.png' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should keep the other refs when enrichFn throws for one', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [
        { platform: 'example', id: 'alice', url: 'https://example.com/@alice' },
        { platform: 'example', id: 'bob', url: 'https://example.com/@bob' },
      ],
    }
    const enrichFn: DiscoverEnrichFn = (ref) => {
      if (ref.id === 'alice') {
        throw new Error('Enrich error')
      }

      return ['https://cdn.example.com/bob.png']
    }
    const options = {
      baseUrl: 'https://example.com',
      handlers: [handler],
      enrichFn,
    }
    const expected = [{ uri: 'https://cdn.example.com/bob.png' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should report an enrichFn throw to onError with the page URL', async () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Enrich error')
    const handler: PlatformHandler = {
      match: () => true,
      resolve: () => [{ platform: 'example', id: 'alice', url: 'https://example.com/@alice' }],
    }
    const enrichFn: DiscoverEnrichFn = () => {
      throw error
    }
    const onError: DiscoverOnErrorFn = (error, context) => {
      reported.push([error, context])
    }
    const options = {
      baseUrl: 'https://example.com/@alice',
      handlers: [handler],
      enrichFn,
    }
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [error, { phase: 'enrichFn', url: 'https://example.com/@alice' }],
    ]

    await discoverUrisFromPlatform(undefined, undefined, options, undefined, onError)

    expect(reported).toEqual(expected)
  })

  it('should report a handler throw to onError with the page URL', async () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Resolve error')
    const throwingHandler: PlatformHandler = {
      match: () => true,
      resolve: () => {
        throw error
      },
    }
    const onError: DiscoverOnErrorFn = (error, context) => {
      reported.push([error, context])
    }
    const options = {
      baseUrl: 'https://example.com/page',
      handlers: [throwingHandler],
    }
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [error, { phase: 'platformHandler', url: 'https://example.com/page' }],
    ]

    await discoverUrisFromPlatform(undefined, undefined, options, undefined, onError)

    expect(reported).toEqual(expected)
  })

  it('should return the entries of the requested URL when no handler matches the page', async () => {
    const handler: PlatformHandler = {
      match: (url) => url === 'https://example.com/popular',
      resolve: () => [{ uri: 'https://example.com/popular/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/popular/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should try the requested URL when a handler matched the page but resolved nothing', async () => {
    const handler: PlatformHandler = {
      match: () => true,
      resolve: (url) => {
        if (url !== 'https://example.com/popular') {
          return []
        }

        return [{ uri: 'https://example.com/popular/feed.xml' }]
      },
    }
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/popular/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should not try the requested URL when a handler produced entries for the page', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return true
      },
      resolve: () => [{ uri: 'https://example.com/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://example.com/page',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(['https://example.com/page'])
  })

  it('should not try the requested URL when a handler produced a ref for the page', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return true
      },
      resolve: () => [
        {
          platform: 'example',
          id: 'alice',
          url: 'https://example.com/@alice',
        },
      ],
    }
    const options = {
      baseUrl: 'https://example.com/page',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(['https://example.com/page'])
  })

  it('should pass no content to the handler for the requested URL', async () => {
    const receivedContents: Array<string | undefined> = []
    const handler: PlatformHandler = {
      match: (url, { content } = {}) => {
        if (url !== 'https://example.com/popular') {
          return false
        }

        receivedContents.push(content)

        return true
      },
      resolve: (_url, { content } = {}) => {
        receivedContents.push(content)

        return []
      },
    }
    const html = '<html><body>Sign in</body></html>'
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(html, undefined, options)

    expect(receivedContents).toEqual([undefined, undefined])
  })

  it('should pass no headers to the handler for the requested URL', async () => {
    const receivedHeaders: Array<Headers | undefined> = []
    const handler: PlatformHandler = {
      match: (url, { headers } = {}) => {
        if (url !== 'https://example.com/popular') {
          return false
        }

        receivedHeaders.push(headers)

        return true
      },
      resolve: (_url, { headers } = {}) => {
        receivedHeaders.push(headers)

        return []
      },
    }
    const headers = new Headers({ 'content-type': 'text/html' })
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, headers, options)

    expect(receivedHeaders).toEqual([undefined, undefined])
  })

  it('should pass handlers the requested URL as matchUrlFn gives it', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com//popular',
      handlers: [handler],
      matchUrlFn: (url: string) => trimUrlValues(normalizeUrl(url, { collapseSlashes: true })),
    }
    const expected = ['https://example.com/login', 'https://example.com/popular']

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(expected)
  })

  it.each(samePageUrls)('should skip %s as the fetched page', async (requestedUrl) => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/page?a=1&b=2',
      requestedUrl,
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(['https://example.com/page?a=1&b=2'])
  })

  it('should skip a requested URL that differs by an empty query', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/page',
      requestedUrl: 'https://example.com/page?',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(['https://example.com/page'])
  })

  it('should skip the requested URL when the fetch ends on another host', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.org/',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(['https://example.org/'])
  })

  it('should try the requested URL when the fetch ends on the www host', async () => {
    const handler: PlatformHandler = {
      match: (url) => url === 'https://example.com/popular',
      resolve: () => [{ uri: 'https://example.com/popular/feed.xml' }],
    }
    const options = {
      baseUrl: 'https://www.example.com/login',
      requestedUrl: 'https://example.com/popular',
      handlers: [handler],
    }
    const expected = [{ uri: 'https://example.com/popular/feed.xml' }]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })

  it('should skip a handler for the requested URL when it declined the page from its content', async () => {
    const handler: PlatformHandler = {
      match: (_url, { content } = {}) => !content?.includes('Create your blog'),
      resolve: (url) => {
        if (url !== 'https://example.com/admin') {
          return []
        }

        return [{ uri: 'https://example.com/posts.rss' }]
      },
    }
    const html = '<html><body>Create your blog</body></html>'
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/admin',
      handlers: [handler],
    }

    expect(await discoverUrisFromPlatform(html, undefined, options)).toHaveLength(0)
  })

  it('should skip a handler for the requested URL when it declined the page from its headers', async () => {
    const handler: PlatformHandler = {
      match: (_url, { headers } = {}) => headers?.get('x-robots-tag') !== 'noindex',
      resolve: (url) => {
        if (url !== 'https://example.com/admin') {
          return []
        }

        return [{ uri: 'https://example.com/posts.rss' }]
      },
    }
    const headers = new Headers({ 'x-robots-tag': 'noindex' })
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/admin',
      handlers: [handler],
    }

    expect(await discoverUrisFromPlatform(undefined, headers, options)).toHaveLength(0)
  })

  it('should keep the other handlers for the requested URL when one declined the page', async () => {
    const decliningHandler: PlatformHandler = {
      match: (_url, { content } = {}) => !content?.includes('Create your blog'),
      resolve: () => [{ uri: 'https://example.com/posts.rss' }],
    }
    const handler: PlatformHandler = {
      match: (url) => url === 'https://example.com/admin',
      resolve: () => [{ uri: 'https://example.com/admin/feed.xml' }],
    }
    const html = '<html><body>Create your blog</body></html>'
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/admin',
      handlers: [decliningHandler, handler],
    }
    const expected = [{ uri: 'https://example.com/admin/feed.xml' }]

    expect(await discoverUrisFromPlatform(html, undefined, options)).toEqual(expected)
  })

  it('should skip the requested URL when it is not an http URL', async () => {
    const receivedUrls: Array<string> = []
    const handler: PlatformHandler = {
      match: (url) => {
        receivedUrls.push(url)

        return false
      },
      resolve: () => [],
    }
    const options = {
      baseUrl: 'https://example.com/page',
      requestedUrl: 'foo://example.com/popular',
      handlers: [handler],
    }

    await discoverUrisFromPlatform(undefined, undefined, options)

    expect(receivedUrls).toEqual(['https://example.com/page'])
  })

  it('should report a handler throw to onError with the requested URL', async () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Resolve error')
    const throwingHandler: PlatformHandler = {
      match: (url) => url === 'https://example.com/popular',
      resolve: () => {
        throw error
      },
    }
    const onError: DiscoverOnErrorFn = (error, context) => {
      reported.push([error, context])
    }
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/popular',
      handlers: [throwingHandler],
    }
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [
        error,
        {
          phase: 'platformHandler',
          url: 'https://example.com/popular',
        },
      ],
    ]

    await discoverUrisFromPlatform(undefined, undefined, options, undefined, onError)

    expect(reported).toEqual(expected)
  })

  it('should report an enrichFn throw to onError with the requested URL', async () => {
    const reported: Array<[unknown, DiscoverErrorContext]> = []
    const error = new Error('Enrich error')
    const handler: PlatformHandler = {
      match: (url) => url === 'https://example.com/@alice',
      resolve: () => [
        {
          platform: 'example',
          id: 'alice',
          url: 'https://example.com/@alice',
        },
      ],
    }
    const enrichFn: DiscoverEnrichFn = () => {
      throw error
    }
    const onError: DiscoverOnErrorFn = (error, context) => {
      reported.push([error, context])
    }
    const options = {
      baseUrl: 'https://example.com/login',
      requestedUrl: 'https://example.com/@alice',
      handlers: [handler],
      enrichFn,
    }
    const expected: Array<[unknown, DiscoverErrorContext]> = [
      [
        error,
        {
          phase: 'enrichFn',
          url: 'https://example.com/@alice',
        },
      ],
    ]

    await discoverUrisFromPlatform(undefined, undefined, options, undefined, onError)

    expect(reported).toEqual(expected)
  })
})
