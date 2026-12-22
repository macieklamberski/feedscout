import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { redditEnricher, redditHandler } from './reddit.js'

const createContext = (responses: Record<string, string>): FaviconEnricherContext => {
  const fetchFn: FetchFn = async (url) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: url in responses ? 200 : 404,
  })

  return { fetchFn }
}

const subredditRef: DiscoverRef = {
  platform: 'reddit',
  id: 'r/javascript',
  url: 'https://reddit.com/r/javascript',
}

const userRef: DiscoverRef = {
  platform: 'reddit',
  id: 'user/alice',
  url: 'https://reddit.com/u/alice',
}

describe('redditHandler', () => {
  describe('match', () => {
    it('should match subreddit URLs', () => {
      expect(redditHandler.match('https://reddit.com/r/javascript')).toBe(true)
    })

    it('should not match domain pages', () => {
      expect(redditHandler.match('https://reddit.com/domain/example.com')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return a subreddit ref', async () => {
      expect(await redditHandler.resolve('https://reddit.com/r/javascript')).toEqual([subredditRef])
    })

    it('should return a user ref for /u/ paths', async () => {
      expect(await redditHandler.resolve('https://reddit.com/u/alice')).toEqual([userRef])
    })

    it('should return empty array for domain pages', async () => {
      expect(await redditHandler.resolve('https://reddit.com/domain/example.com')).toHaveLength(0)
    })
  })
})

describe('redditEnricher', () => {
  it('should return no icon for a subreddit ref', async () => {
    const expected: Array<string> = []

    expect(await redditEnricher(subredditRef, createContext({}))).toEqual(expected)
  })

  it('should return undefined for a ref of another platform', async () => {
    const value: DiscoverRef = {
      platform: 'mastodon',
      id: 'user',
      url: 'https://example.com/@user',
    }

    expect(await redditEnricher(value, createContext({}))).toBeUndefined()
  })
})
