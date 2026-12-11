import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, DiscoverUriHint, FetchFn, FetchFnOptions } from '../../common/types.js'
import type { FeedEnricherContext } from '../types.js'
import {
  parseSimplecastUrl,
  type SimplecastUrl,
  simplecastEnricher,
  simplecastHandler,
} from './simplecast.js'

type Request = {
  url: string
  options?: FetchFnOptions
}

const searchUrl = 'https://api.simplecast.com/sites/search'
const podcastUrl = 'https://api.simplecast.com/podcasts/4e94872a-377f-464b-8974-b822f6c22343'

const aliceRef: DiscoverRef = {
  platform: 'simplecast',
  id: 'alice',
  url: 'https://alice.simplecast.com/episodes/pilot',
}

const createContext = (
  responses: Record<string, { status?: number; body: string }>,
  requests: Array<Request> = [],
): FeedEnricherContext => {
  const fetchFn: FetchFn = (url, options) => {
    requests.push({ url, options })
    const response = responses[url]

    return {
      headers: new Headers(),
      body: response?.body ?? '',
      url,
      status: response ? (response.status ?? 200) : 404,
    }
  }

  return { fetchFn }
}

const searchBody = JSON.stringify({
  podcast: { id: '4e94872a-377f-464b-8974-b822f6c22343' },
})
const podcastBody = JSON.stringify({ feed_url: 'https://feeds.simplecast.com/KqgBcmTA' })

describe('parseSimplecastUrl', () => {
  it('should return the show for a show page', () => {
    const value = 'https://alice.simplecast.com'
    const expected: SimplecastUrl = { kind: 'show', show: 'alice' }

    expect(parseSimplecastUrl(value)).toEqual(expected)
  })

  it('should return the show for an episode page', () => {
    const value = 'https://alice.simplecast.com/episodes/pilot'
    const expected: SimplecastUrl = { kind: 'show', show: 'alice' }

    expect(parseSimplecastUrl(value)).toEqual(expected)
  })

  it('should return the show for a simplecast.fm page', () => {
    const value = 'https://alice.simplecast.fm/episodes/pilot'
    const expected: SimplecastUrl = { kind: 'show', show: 'alice' }

    expect(parseSimplecastUrl(value)).toEqual(expected)
  })

  const rejectedValues: Array<string> = [
    'https://simplecast.com',
    'https://www.simplecast.com',
    'https://feeds.simplecast.com/KqgBcmTA',
    'https://example.com',
  ]

  it.each(rejectedValues)('should return undefined for %s', (value) => {
    expect(parseSimplecastUrl(value)).toBeUndefined()
  })
})

describe('simplecastHandler', () => {
  describe('match', () => {
    it('should match a show page', () => {
      expect(simplecastHandler.match('https://alice.simplecast.com')).toBe(true)
    })

    it('should not match a page outside Simplecast', () => {
      expect(simplecastHandler.match('https://example.com')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return a ref for a show page', () => {
      const value = 'https://alice.simplecast.com/episodes/pilot'

      expect(simplecastHandler.resolve(value)).toEqual([aliceRef])
    })

    it('should return empty array for a page on another host', () => {
      const value = 'https://example.com/'

      expect(simplecastHandler.resolve(value)).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should claim a Simplecast feed URL', () => {
      const value = 'https://feeds.simplecast.com/KqgBcmTA'
      const expected: DiscoverUriHint = {
        key: 'simplecast:podcast',
        label: 'Podcast',
      }

      expect(simplecastHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('simplecastEnricher', () => {
  describe('happy paths', () => {
    it('should return the feed URL of the podcast the page belongs to', async () => {
      const context = createContext({
        [searchUrl]: { body: searchBody },
        [podcastUrl]: { body: podcastBody },
      })
      const expected = ['https://feeds.simplecast.com/KqgBcmTA']

      expect(await simplecastEnricher(aliceRef, context)).toEqual(expected)
    })

    it('should post the show address to the site search and read the podcast', async () => {
      const requests: Array<Request> = []
      const context = createContext(
        {
          [searchUrl]: { body: searchBody },
          [podcastUrl]: { body: podcastBody },
        },
        requests,
      )
      const expected: Array<Request> = [
        {
          url: searchUrl,
          options: {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{"url":"https://alice.simplecast.com"}',
          },
        },
        { url: podcastUrl, options: undefined },
      ]

      await simplecastEnricher(aliceRef, context)

      expect(requests).toEqual(expected)
    })
  })

  describe('sad paths', () => {
    it('should return undefined for a ref of another platform', async () => {
      const ref: DiscoverRef = {
        platform: 'example',
        id: 'alice',
        url: 'https://example.com/alice',
      }

      expect(await simplecastEnricher(ref, createContext({}))).toBeUndefined()
    })

    it('should return empty array for a ref without a show name', async () => {
      const ref: DiscoverRef = { platform: 'simplecast', id: '', url: 'https://simplecast.com/' }
      const value = await simplecastEnricher(ref, createContext({}))

      expect(value).toHaveLength(0)
    })

    it('should reject when the site search does not know the page', () => {
      const throwing = () => simplecastEnricher(aliceRef, createContext({}))
      const expected = 'Unexpected status 404 from https://api.simplecast.com/sites/search'

      expect(throwing()).rejects.toThrow(expected)
    })

    it('should reject without reading the podcast when the site search fails', async () => {
      const requests: Array<Request> = []
      const context = createContext({ [searchUrl]: { status: 500, body: '' } }, requests)
      const throwing = () => simplecastEnricher(aliceRef, context)
      const expected = 'Unexpected status 500 from https://api.simplecast.com/sites/search'

      await expect(throwing()).rejects.toThrow(expected)
      expect(requests.map((request) => request.url)).toEqual([searchUrl])
    })

    it('should reject when the podcast request fails', () => {
      const context = createContext({
        [searchUrl]: { body: searchBody },
        [podcastUrl]: { status: 500, body: '' },
      })
      const throwing = () => simplecastEnricher(aliceRef, context)

      const expected =
        'Unexpected status 500 from https://api.simplecast.com/podcasts/4e94872a-377f-464b-8974-b822f6c22343'

      expect(throwing()).rejects.toThrow(expected)
    })

    it('should reject when the site search returns invalid JSON', () => {
      const context = createContext({ [searchUrl]: { body: 'not-json' } })
      const throwing = () => simplecastEnricher(aliceRef, context)

      expect(throwing()).rejects.toThrow('JSON Parse error: Unexpected identifier "not"')
    })
  })

  describe('edge cases', () => {
    it('should return empty array without reading the podcast when the search has no id', async () => {
      const requests: Array<Request> = []
      const context = createContext({ [searchUrl]: { body: JSON.stringify({}) } }, requests)

      const value = await simplecastEnricher(aliceRef, context)

      expect(value).toHaveLength(0)
      expect(requests.map((request) => request.url)).toEqual([searchUrl])
    })

    it('should return empty array when the podcast has no feed URL', async () => {
      const context = createContext({
        [searchUrl]: { body: searchBody },
        [podcastUrl]: { body: JSON.stringify({ feed_url: '' }) },
      })

      const value = await simplecastEnricher(aliceRef, context)

      expect(value).toHaveLength(0)
    })
  })
})
