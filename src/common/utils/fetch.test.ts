import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import { composeDiscoverHooks } from '../discover/defaults.js'
import type {
  DiscoverErrorContext,
  DiscoverOnErrorFn,
  FetchFn,
  FetchFnOptions,
  FetchFnResponse,
  ResolveUrlFn,
} from '../types.js'
import {
  createStatusError,
  getPointedUrl,
  getPointerValue,
  getResponseText,
  normalizeInput,
  parseResponseJson,
  withTextBody,
} from './fetch.js'

const createResponse = (
  body: FetchFnResponse['body'],
  status = 200,
  url = 'https://example.com/api',
): FetchFnResponse => {
  return { headers: new Headers(), body, url, status }
}

describe('withTextBody', () => {
  const encoder = new TextEncoder()

  const createFetchFn = (body: string | ReadableStream<Uint8Array>): FetchFn => {
    return (url) => {
      return { url, body, headers: new Headers({ etag: '"1"' }), status: 200 }
    }
  }

  const createStream = (chunks: Array<Uint8Array>): ReadableStream<Uint8Array> => {
    return new ReadableStream({
      start: (controller) => {
        for (const chunk of chunks) {
          controller.enqueue(chunk)
        }

        controller.close()
      },
    })
  }

  it('should read a stream body to text and keep the rest of the response', async () => {
    const value = withTextBody(createFetchFn(createStream([encoder.encode('<rss></rss>')])))
    const expected = {
      url: 'https://example.com/feed.xml',
      body: '<rss></rss>',
      headers: new Headers({ etag: '"1"' }),
      status: 200,
    }

    expect(await value('https://example.com/feed.xml')).toEqual(expected)
  })

  it('should decode a multi-byte character split across chunks', async () => {
    const bytes = encoder.encode('<title>Zażółć</title>')
    const value = withTextBody(createFetchFn(createStream([bytes.slice(0, 10), bytes.slice(10)])))

    expect(await value('https://example.com/feed.xml')).toMatchObject({
      body: '<title>Zażółć</title>',
    })
  })

  it('should keep the url, headers and status of a native Response', async () => {
    const response = new Response('<rss></rss>', { headers: { etag: '"1"' }, status: 203 })
    Object.defineProperty(response, 'url', { value: 'https://example.com/final.xml' })
    const value = withTextBody(() => response as FetchFnResponse)
    const expected = {
      url: 'https://example.com/final.xml',
      body: '<rss></rss>',
      status: 203,
    }
    const answer = await value('https://example.com/feed.xml')

    expect(answer).toMatchObject(expected)
    expect(answer.headers.get('etag')).toBe('"1"')
  })

  it('should pass a string body through', async () => {
    const value = withTextBody(createFetchFn('<rss></rss>'))

    expect(await value('https://example.com/feed.xml')).toMatchObject({
      body: '<rss></rss>',
    })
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

  it('should return object input under the url as typed', async () => {
    const value = {
      url: 'https://example.com',
      content: '<html>existing content</html>',
      headers: new Headers({ 'content-type': 'text/html' }),
    }
    const expected = {
      url: 'https://example.com',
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
      url: 'https://example.com',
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
      url: 'https://example.com',
      content: '<html></html>',
      keptUrl: 'https://example.com',
    }

    expect(await normalizeInput(value, fetchFn, hooks)).toEqual(expected)
  })

  const refusedUrls = ['', '   ', 'alice@example.com', 'file:///Users/alice/feed.xml']

  it.each(refusedUrls)(
    'should keep and report the refused url "%s" of an object input',
    async (url) => {
      const contexts: Array<DiscoverErrorContext> = []
      const value = {
        url,
        content: '<rss></rss>',
      }
      const expected: Array<DiscoverErrorContext> = [{ phase: 'fetchInput', url }]
      const onError: DiscoverOnErrorFn = (_error, context) => {
        contexts.push(context)
      }

      expect(await normalizeInput(value, fetchFn, hooks, onError)).toEqual(value)
      expect(contexts).toEqual(expected)
    },
  )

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
      url: 'https://example.com',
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
      url: 'https://example.com',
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

describe('createStatusError', () => {
  it('should carry the status and URL in the message and the cause', () => {
    const value = createResponse('Not Found', 404)
    const expected = {
      message: 'Unexpected status 404 from https://example.com/api',
      cause: {
        status: 404,
        url: 'https://example.com/api',
      },
    }

    expect(createStatusError(value)).toMatchObject(expected)
  })
})

describe('getResponseText', () => {
  it('should return the body of a successful response', () => {
    expect(getResponseText(createResponse('<html></html>'))).toBe('<html></html>')
  })

  it('should throw when the body is a ReadableStream', () => {
    const throwing = () => getResponseText(createResponse(new ReadableStream()))

    expect(throwing).toThrow('Unexpected stream body from https://example.com/api')
  })

  it('should throw on a non-2xx response with the status and URL', () => {
    const throwing = () => getResponseText(createResponse('Not Found', 404))

    expect(throwing).toThrow('Unexpected status 404 from https://example.com/api')
  })
})

describe('parseResponseJson', () => {
  it('should parse valid JSON string', () => {
    expect(parseResponseJson(createResponse('{"key":"value"}'))).toEqual({ key: 'value' })
  })

  it('should parse JSON arrays', () => {
    expect(parseResponseJson(createResponse('[1,2,3]'))).toEqual([1, 2, 3])
  })

  it('should throw on invalid JSON string', () => {
    const throwing = () => parseResponseJson(createResponse('not-json'))

    expect(throwing).toThrow()
  })

  it('should throw when body is a ReadableStream', () => {
    const throwing = () => parseResponseJson(createResponse(new ReadableStream()))

    expect(throwing).toThrow('Unexpected stream body')
  })

  it('should throw on empty string', () => {
    const throwing = () => parseResponseJson(createResponse(''))

    expect(throwing).toThrow()
  })

  it('should throw on a non-2xx response with a JSON body', () => {
    const throwing = () => parseResponseJson(createResponse('{"error":"not found"}', 404))

    expect(throwing).toThrow('Unexpected status 404')
  })
})

describe('getPointerValue', () => {
  it('should return the value a pointer names', () => {
    const value = { images: { avatar: { src: 'https://example.com/avatar.jpg' } } }
    const expected = 'https://example.com/avatar.jpg'

    expect(getPointerValue(value, '/images/avatar/src')).toBe(expected)
  })

  it('should read an array item by its index', () => {
    const value = { icons: ['https://example.com/small.png', 'https://example.com/big.png'] }
    const expected = 'https://example.com/big.png'

    expect(getPointerValue(value, '/icons/1')).toBe(expected)
  })

  it('should unescape a slash and a tilde in a segment', () => {
    const value = { 'a/b': { 'c~d': 'https://example.com/avatar.jpg' } }
    const expected = 'https://example.com/avatar.jpg'

    expect(getPointerValue(value, '/a~1b/c~0d')).toBe(expected)
  })

  it('should return the whole document for the empty pointer', () => {
    const value = { avatar: 'https://example.com/avatar.jpg' }

    expect(getPointerValue(value, '')).toBe(value)
  })

  it('should return undefined for a path through a string', () => {
    const value = { avatar: 'https://example.com/avatar.jpg' }

    expect(getPointerValue(value, '/avatar/src')).toBeUndefined()
  })
})

describe('getPointedUrl', () => {
  it('should return the first pointer that names a non-empty string', () => {
    const value = {
      assets: { avatar: '' },
      images: { avatar: { src: 'https://example.com/a.jpg' } },
    }
    const expected = 'https://example.com/a.jpg'

    expect(getPointedUrl(value, ['/assets/avatar', '/images/avatar/src'])).toBe(expected)
  })

  it('should return undefined when no pointer names a string', () => {
    const value = { assets: {} }

    expect(getPointedUrl(value, ['/assets/avatar'])).toBeUndefined()
  })
})
