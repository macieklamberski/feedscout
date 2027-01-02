import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { FetchFnResponse, ResolveUrlFn } from '../types.js'
import {
  createPageReadLink,
  createReadLink,
  findBaseElement,
  findTextUrlValue,
  getMetaLink,
  getReadLink,
  getResponseReadLink,
  readPageUrl,
} from './links.js'

const createResponse = (
  body: FetchFnResponse['body'],
  status = 200,
  url = 'https://example.com/api',
): FetchFnResponse => {
  return { headers: new Headers(), body, url, status }
}

describe('readPageUrl', () => {
  it('should return the page url when a base href moves the links elsewhere', () => {
    const content = '<base href="https://cdn.example.net/assets/">'
    const readLink = createPageReadLink('https://example.com/blog/a-post', content, undefined)
    const value = readPageUrl('https://example.com/blog/a-post', readLink)
    const expected = 'https://example.com/blog/a-post'

    expect<string | undefined>(value).toBe(expected)
  })

  it('should return the page url as resolveUrlFn reads it', () => {
    const resolveUrlFn: ResolveUrlFn = (url) => {
      return url.replace('https://www.', 'https://')
    }
    const url = 'https://www.example.com/blog/'
    const value = readPageUrl(url, createPageReadLink(url, undefined, resolveUrlFn))
    const expected = 'https://example.com/blog/'

    expect<string | undefined>(value).toBe(expected)
  })

  it('should return the page url as given when resolveUrlFn refuses it', () => {
    const resolveUrlFn: ResolveUrlFn = () => undefined
    const url = 'https://example.com/blog/'
    const value = readPageUrl(url, createPageReadLink(url, undefined, resolveUrlFn))

    expect<string | undefined>(value).toBe(url)
  })
})

describe('findTextUrlValue', () => {
  const feedPrefix = 'https://feeds.example.com/'

  const readFeedId = (url: string): string | undefined => {
    if (!url.startsWith(feedPrefix)) {
      return
    }

    return url.slice(feedPrefix.length)
  }

  it('should return the value read from a URL in an attribute', () => {
    const value = '<a href="https://feeds.example.com/abc123">RSS</a>'
    const expected = 'abc123'

    expect(findTextUrlValue(value, readFeedId)).toBe(expected)
  })

  it('should return the value read from a URL in a JSON value', () => {
    const value = '{"key":"rss","url":"https://feeds.example.com/abc123","position":0}'
    const expected = 'abc123'

    expect(findTextUrlValue(value, readFeedId)).toBe(expected)
  })

  it('should skip a URL the read refuses', () => {
    const value = `
      <a href="https://example.com/feed">RSS</a>
      <a href="https://feeds.example.com/abc123">RSS</a>
    `
    const expected = 'abc123'

    expect(findTextUrlValue(value, readFeedId)).toBe(expected)
  })

  it('should return undefined when the read refuses every URL', () => {
    const value = '<a href="https://example.com/feed">RSS</a>'

    expect(findTextUrlValue(value, readFeedId)).toBeUndefined()
  })

  it('should return undefined without content', () => {
    expect(findTextUrlValue(undefined, readFeedId)).toBeUndefined()
  })

  it('should read a long run of slashes in linear time', () => {
    const value = `https:${'/'.repeat(200_000)}`

    expect(findTextUrlValue(value, readFeedId)).toBeUndefined()
  })
})

describe('findBaseElement', () => {
  it('should return the first base with an href', () => {
    const value = `
      <base href="https://example.com/first/">
      <base href="https://example.com/second/">
    `
    const expected = 'https://example.com/first/'

    const base = findBaseElement(value)

    expect(base?.attribs.href).toBe(expected)
  })

  it('should skip a base without an href', () => {
    const value = `
      <base target="_blank">
      <base href="https://example.com/blog/">
    `
    const expected = 'https://example.com/blog/'

    const base = findBaseElement(value)

    expect(base?.attribs.href).toBe(expected)
  })

  it('should stop at a base whose href is empty', () => {
    const value = `
      <base href="">
      <base href="https://example.com/blog/">
    `
    const expected = ''

    const base = findBaseElement(value)

    expect(base?.attribs.href).toBe(expected)
  })

  it('should return undefined for undefined content', () => {
    expect(findBaseElement(undefined)).toBeUndefined()
  })
})

describe('createReadLink', () => {
  it('should resolve a relative link against the base', () => {
    const readLink = createReadLink('https://example.com/blog/post', undefined)
    const expected = 'https://example.com/blog/feed.xml'

    expect<string | undefined>(readLink('feed.xml')).toBe(expected)
  })

  it('should resolve through the caller resolveUrlFn', () => {
    const resolveUrlFn: ResolveUrlFn = (url, base) => {
      return `https://proxy.example.net/?url=${encodeURIComponent(resolveUrl(url, base) ?? url)}`
    }
    const readLink = createReadLink('https://example.com/blog/post', resolveUrlFn)
    const expected = 'https://proxy.example.net/?url=https%3A%2F%2Fexample.com%2Ffeed.xml'

    expect<string | undefined>(readLink('/feed.xml')).toBe(expected)
  })

  it('should return undefined for a relative link the caller resolveUrlFn leaves relative', () => {
    const resolveUrlFn: ResolveUrlFn = (url) => url
    const readLink = createReadLink('https://example.com/blog/post', resolveUrlFn)

    expect(readLink('/feed.xml')).toBeUndefined()
  })

  it('should return undefined for a missing link', () => {
    const readLink = createReadLink('https://example.com/blog/post', undefined)

    expect(readLink(undefined)).toBeUndefined()
  })

  it('should return undefined for an empty link', () => {
    const readLink = createReadLink('https://example.com/blog/post', undefined)

    expect(readLink('')).toBeUndefined()
  })
})

describe('getReadLink', () => {
  it('should return the reader the context holds', () => {
    const readLink = createReadLink('https://example.org/blog/', undefined)
    const value = getReadLink('https://example.com/alice', { readLink })
    const expected = 'https://example.org/blog/feed.xml'

    expect<string | undefined>(value('feed.xml')).toBe(expected)
  })

  it('should read against the page url when the context holds no reader', () => {
    const value = getReadLink('https://example.com/alice/', undefined)
    const expected = 'https://example.com/alice/feed.xml'

    expect<string | undefined>(value('feed.xml')).toBe(expected)
  })

  it('should return one reader for every call on the same page and hook', () => {
    const first = getReadLink('https://example.com/alice/', undefined)
    const second = getReadLink('https://example.com/alice/', undefined)

    expect(second).toBe(first)
  })

  it('should read through a hook passed after a call on the same page without one', () => {
    const rewriteLink: ResolveUrlFn = () => {
      return 'https://example.org/mirror/feed.xml'
    }
    getReadLink('https://example.com/alice/', undefined)
    const value = getReadLink('https://example.com/alice/', { resolveUrlFn: rewriteLink })
    const expected = 'https://example.org/mirror/feed.xml'

    expect<string | undefined>(value('feed.xml')).toBe(expected)
  })

  it('should read against a page url that differs from the last call', () => {
    getReadLink('https://example.com/alice/', undefined)
    const value = getReadLink('https://example.com/bob/', undefined)
    const expected = 'https://example.com/bob/feed.xml'

    expect<string | undefined>(value('feed.xml')).toBe(expected)
  })

  it('should read against the base href of a page content that differs from the last call', () => {
    getReadLink('https://example.com/alice/', { content: '<base href="https://example.org/a/">' })
    const value = getReadLink('https://example.com/alice/', {
      content: '<base href="https://example.org/b/">',
    })
    const expected = 'https://example.org/b/feed.xml'

    expect<string | undefined>(value('feed.xml')).toBe(expected)
  })
})

describe('getMetaLink', () => {
  it('should read a meta content as a link of the page', () => {
    const value = '<meta property="og:image" content="/avatars/alice.png">'
    const readLink = createReadLink('https://example.com/alice', undefined)
    const expected = 'https://example.com/avatars/alice.png'

    expect<string | undefined>(getMetaLink(value, 'og:image', readLink)).toBe(expected)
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
