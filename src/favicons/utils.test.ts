import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { FetchFnResponse } from '../common/types.js'
import {
  createStatusError,
  getPointedUrl,
  getPointerValue,
  getResponseReadLink,
  getResponseText,
  parseResponseJson,
} from './utils.js'

const createResponse = (
  body: FetchFnResponse['body'],
  status = 200,
  url = 'https://example.com/api',
): FetchFnResponse => {
  return { headers: new Headers(), body, url, status }
}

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

describe('getResponseReadLink', () => {
  it('should resolve a relative URL against the URL the response came from', () => {
    const response = createResponse('', 200, 'https://cdn.example.org/api/v1/accounts/alice')
    const expected = 'https://cdn.example.org/avatars/alice.png'

    const readLink = getResponseReadLink(response, {})

    expect<string | undefined>(readLink('/avatars/alice.png')).toBe(expected)
  })

  it('should resolve through the caller resolveUrlFn', () => {
    const response = createResponse('', 200, 'https://example.com/api/v1/accounts/alice')
    const resolveUrlFn = (url: string, base?: string) => {
      return `https://proxy.example.net/?url=${encodeURIComponent(resolveUrl(url, base) ?? url)}`
    }
    const expected =
      'https://proxy.example.net/?url=https%3A%2F%2Fexample.com%2Favatars%2Falice.png'

    const readLink = getResponseReadLink(response, { resolveUrlFn })

    expect<string | undefined>(readLink('/avatars/alice.png')).toBe(expected)
  })

  it('should return undefined for a missing value', () => {
    const response = createResponse('')

    const readLink = getResponseReadLink(response, {})

    expect(readLink(undefined)).toBeUndefined()
  })
})
