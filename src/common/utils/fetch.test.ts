import { describe, expect, it } from 'bun:test'
import type { FetchFn, FetchFnResponse } from '../types.js'
import {
  createStatusError,
  getPointedUrl,
  getPointerValue,
  getResponseText,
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
