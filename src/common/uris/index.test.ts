import { describe, expect, it } from 'bun:test'
import { normalizeUrl, trimArray } from 'trousse'
import type { DiscoverUriHint, FetchFn } from '../types.js'
import { discoverUris } from './index.js'

// A root `.xml` path is a user's feed, as on Plurk.
const userFeedRegex = /^https:\/\/example\.com\/[^/]+\.xml$/
const userFeedHint: DiscoverUriHint = { key: 'plurk:plurks', label: 'Plurks' }

const getFeedHint = (url: string): DiscoverUriHint | undefined => {
  if (!userFeedRegex.test(url)) {
    return
  }

  return userFeedHint
}

describe('discoverUris', () => {
  it('should return empty object when no methods configured', async () => {
    const value = await discoverUris({})
    const expected = {}

    expect(value).toEqual(expected)
  })

  it('should discover URIs from Feed method', async () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example',
      favicon: 'https://example.com/favicon.ico',
      items: [],
    })
    const value = await discoverUris({
      feed: {
        content,
        options: {
          extractUrls: ({ format, feed }) => {
            if (format === 'json') {
              return trimArray([feed.favicon])
            }
            return []
          },
        },
      },
    })
    const expected = { feed: [{ uri: 'https://example.com/favicon.ico' }] }

    expect(value).toEqual(expected)
  })

  it('should discover URIs from HTML method', async () => {
    const value = await discoverUris({
      html: {
        html: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
          anchorUris: [],
          anchorIgnoredUris: [],
          anchorLabels: [],
        },
      },
    })
    const expected = { html: [{ uri: '/feed.xml', isDeclared: true }] }

    expect(value).toEqual(expected)
  })

  it('should discover URIs from Headers method', async () => {
    const headers = new Headers({
      Link: '</feed.xml>; rel="alternate"; type="application/rss+xml"',
    })
    const value = await discoverUris({
      headers: {
        headers,
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
        },
      },
    })
    const expected = { headers: [{ uri: '/feed.xml' }] }

    expect(value).toEqual(expected)
  })

  it('should discover URIs from Guess method', async () => {
    const value = await discoverUris({
      guess: {
        options: {
          baseUrl: 'https://example.com',
          uris: ['/feed.xml', '/rss.xml'],
        },
      },
    })
    const expected = {
      guess: [{ uri: 'https://example.com/feed.xml' }, { uri: 'https://example.com/rss.xml' }],
    }

    expect(value).toEqual(expected)
  })

  it('should return URIs from all methods in separate properties', async () => {
    const headers = new Headers({
      Link: '</rss.xml>; rel="alternate"; type="application/rss+xml"',
    })
    const value = await discoverUris({
      html: {
        html: '<link rel="alternate" type="application/rss+xml" href="/feed.xml">',
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
          anchorUris: [],
          anchorIgnoredUris: [],
          anchorLabels: [],
        },
      },
      headers: {
        headers,
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
        },
      },
      guess: {
        options: {
          baseUrl: 'https://example.com',
          uris: ['/atom.xml'],
        },
      },
    })
    const expected = {
      html: [{ uri: '/feed.xml', isDeclared: true }],
      headers: [{ uri: '/rss.xml' }],
      guess: [{ uri: 'https://example.com/atom.xml' }],
    }

    expect(value).toEqual(expected)
  })

  it('should keep duplicate URIs across methods in separate properties', async () => {
    const headers = new Headers({
      Link: '</feed.xml>; rel="alternate"; type="application/rss+xml", </rss.xml>; rel="alternate"; type="application/rss+xml"',
    })
    const value = await discoverUris({
      html: {
        html: '<link rel="alternate" type="application/rss+xml" href="/feed.xml"><link rel="feed" href="/rss.xml">',
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }, { rel: 'feed' }],
          anchorUris: [],
          anchorIgnoredUris: [],
          anchorLabels: [],
        },
      },
      headers: {
        headers,
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
        },
      },
    })
    const expected = {
      html: [
        { uri: '/feed.xml', isDeclared: true },
        { uri: '/rss.xml', isDeclared: true },
      ],
      headers: [{ uri: '/feed.xml' }, { uri: '/rss.xml' }],
    }

    expect(value).toEqual(expected)
  })

  it('should skip methods that return empty results', async () => {
    const value = await discoverUris({
      html: {
        html: '<div>No feeds here</div>',
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
          anchorUris: [],
          anchorIgnoredUris: [],
          anchorLabels: [],
        },
      },
      guess: {
        options: {
          baseUrl: 'https://example.com',
          uris: ['/rss.xml'],
        },
      },
    })
    const expected = { guess: [{ uri: 'https://example.com/rss.xml' }] }

    expect(value).toEqual(expected)
  })

  it('should pass through array entries from platform handler', async () => {
    const value = await discoverUris({
      platform: {
        options: {
          baseUrl: 'https://example.com',
          handlers: [
            {
              match: () => true,
              resolve: () => [
                { uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'] },
                { uri: 'https://example.com/atom.xml' },
              ],
            },
          ],
        },
      },
    })
    const expected = {
      platform: [
        { uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'] },
        { uri: 'https://example.com/atom.xml' },
      ],
    }

    expect(value).toEqual(expected)
  })

  it('should return empty object when all methods return empty arrays', async () => {
    const value = await discoverUris({
      html: {
        html: '<div>No feeds</div>',
        options: {
          linkSelectors: [{ rel: 'alternate', types: ['application/rss+xml'] }],
          anchorUris: [],
          anchorIgnoredUris: [],
          anchorLabels: [],
        },
      },
      guess: {
        options: {
          baseUrl: 'https://example.com',
          uris: [],
        },
      },
    })

    expect(value).toEqual({})
  })

  it('should filter undefined entries from feed extractUrls via trimArray', async () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example',
      items: [],
    })
    const value = await discoverUris({
      feed: {
        content,
        options: {
          extractUrls: () => trimArray([undefined, '/valid']),
        },
      },
    })
    const expected = { feed: [{ uri: '/valid' }] }

    expect(value).toEqual(expected)
  })

  it('should handle mixed string and array entries across methods', async () => {
    const value = await discoverUris({
      platform: {
        options: {
          baseUrl: 'https://example.com',
          handlers: [
            {
              match: () => true,
              resolve: () => [
                { uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'] },
              ],
            },
          ],
        },
      },
      guess: {
        options: {
          baseUrl: 'https://example.com',
          uris: ['/atom.xml'],
        },
      },
    })
    const expected = {
      platform: [{ uri: ['https://example.com/feed/', 'https://example.com/?feed=rss'] }],
      guess: [{ uri: 'https://example.com/atom.xml' }],
    }

    expect(value).toEqual(expected)
  })

  it('should forward content, headers, and fetchFn to platform handler resolve', async () => {
    let received: {
      content: string | undefined
      headers: Headers | undefined
      fetchFn: FetchFn | undefined
    } = { content: undefined, headers: undefined, fetchFn: undefined }
    const content = '<html>platform page</html>'
    const headers = new Headers({ 'content-type': 'text/html' })
    const fetchFn: FetchFn = (url) => {
      return Promise.resolve({
        url,
        body: '',
        headers: new Headers(),
        status: 200,
      })
    }

    await discoverUris(
      {
        platform: {
          content,
          headers,
          options: {
            baseUrl: 'https://example.com',
            handlers: [
              {
                match: () => true,
                resolve: (
                  _url,
                  {
                    content: resolveContent,
                    headers: resolveHeaders,
                    fetchFn: resolveFetchFn,
                  } = {},
                ) => {
                  received = {
                    content: resolveContent,
                    headers: resolveHeaders,
                    fetchFn: resolveFetchFn,
                  }

                  return []
                },
              },
            ],
          },
        },
      },
      fetchFn,
    )
    const expected = {
      content,
      headers,
      fetchFn: expect.any(Function),
    }

    expect(received).toEqual(expected)
  })

  describe('guess exclusion', () => {
    it('should drop guesses a handler claims as its feeds', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com/alice',
            handlers: [
              {
                match: () => true,
                resolve: () => [{ uri: 'https://example.com/alice.xml' }],
                getFeedHint,
              },
            ],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/feed.xml', '/feed', '/rss.xml'],
          },
        },
      })
      const expected = {
        platform: [{ uri: 'https://example.com/alice.xml' }],
        guess: [{ uri: 'https://example.com/feed' }],
      }

      expect(value).toEqual(expected)
    })

    it('should drop a guess a handler claims as matchUrlFn gives it', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com/alice',
            handlers: [{ match: () => false, resolve: () => [], getFeedHint }],
            matchUrlFn: (url: string) => normalizeUrl(url, { stripTrailingSlash: true }),
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/feed.xml/', '/rss'],
          },
        },
      })
      const expected = {
        guess: [{ uri: 'https://example.com/rss' }],
      }

      expect(value).toEqual(expected)
    })

    it('should keep a guess the platform method emitted', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com/feed',
            handlers: [
              {
                match: () => true,
                resolve: () => [{ uri: 'https://example.com/feed.xml' }],
                getFeedHint,
              },
            ],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/feed.xml', '/rss.xml'],
          },
        },
      })
      const expected = {
        platform: [{ uri: 'https://example.com/feed.xml' }],
        guess: [{ uri: 'https://example.com/feed.xml' }],
      }

      expect(value).toEqual(expected)
    })

    it('should keep a guess the platform method emitted as matchUrlFn gives it', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com/feed',
            handlers: [
              {
                match: () => true,
                resolve: () => [{ uri: 'https://example.com/feed.xml' }],
                getFeedHint,
              },
            ],
            matchUrlFn: (url: string) => normalizeUrl(url, { stripTrailingSlash: true }),
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/feed.xml/', '/rss.xml'],
          },
        },
      })
      const expected = {
        platform: [{ uri: 'https://example.com/feed.xml' }],
        guess: [{ uri: 'https://example.com/feed.xml/' }],
      }

      expect(value).toEqual(expected)
    })

    it('should drop claimed guesses when the matched handler resolves nothing', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com',
            handlers: [{ match: () => true, resolve: () => [], getFeedHint }],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/feed.xml', '/feed'],
          },
        },
      })
      const expected = { guess: [{ uri: 'https://example.com/feed' }] }

      expect(value).toEqual(expected)
    })

    it('should keep the alternatives of a guess no handler claims', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com',
            handlers: [{ match: () => true, resolve: () => [], getFeedHint }],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: [
              ['/feed.xml', '/feed'],
              ['/rss.xml', '/index.xml'],
            ],
          },
        },
      })
      const expected = { guess: [{ uri: ['https://example.com/feed'] }] }

      expect(value).toEqual(expected)
    })

    it('should keep all guesses when no handler claims them', async () => {
      const value = await discoverUris({
        platform: {
          options: {
            baseUrl: 'https://example.com',
            handlers: [{ match: () => false, resolve: () => [] }],
          },
        },
        guess: {
          options: {
            baseUrl: 'https://example.com',
            uris: ['/feed.xml', '/rss.xml'],
          },
        },
      })
      const expected = {
        guess: [{ uri: 'https://example.com/feed.xml' }, { uri: 'https://example.com/rss.xml' }],
      }

      expect(value).toEqual(expected)
    })
  })
})
