import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { mediumEnricher, mediumHandler } from './medium.js'

const createContext = (responses: Record<string, string>): FaviconEnricherContext => {
  const fetchFn: FetchFn = async (url) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: url in responses ? 200 : 404,
  })

  return { fetchFn }
}

const createRef = (url: string, id: string): DiscoverRef => {
  return { platform: 'medium', id, url }
}

const createFeed = (imageUrl?: string): string => {
  const image = imageUrl
    ? `<image><url>${imageUrl}</url><title>Stories on Medium</title></image>`
    : ''

  return `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <title>Stories on Medium</title>
        <link>https://medium.com/@alice</link>
        ${image}
        <generator>Medium</generator>
      </channel>
    </rss>
  `
}

describe('mediumHandler', () => {
  describe('match', () => {
    it('should match profile URLs', () => {
      expect(mediumHandler.match('https://medium.com/@alice', {})).toBe(true)
    })

    it('should match subdomains', () => {
      expect(mediumHandler.match('https://alice.medium.com', {})).toBe(true)
    })

    it('should not match tag pages', () => {
      expect(mediumHandler.match('https://medium.com/tag/javascript', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return a ref for a profile', async () => {
      const url = 'https://medium.com/@alice'
      const expected = [{ platform: 'medium', id: '@alice', url }]

      expect(await mediumHandler.resolve(url, {})).toEqual(expected)
    })

    it('should return a ref for a publication', async () => {
      const url = 'https://medium.com/the-startup'
      const expected = [{ platform: 'medium', id: 'the-startup', url }]

      expect(await mediumHandler.resolve(url, {})).toEqual(expected)
    })

    it('should return a ref for a subdomain', async () => {
      const url = 'https://alice.medium.com/hello-world-1a2b3c'
      const expected = [{ platform: 'medium', id: 'alice', url }]

      expect(await mediumHandler.resolve(url, {})).toEqual(expected)
    })

    it('should return empty array for tag pages', async () => {
      expect(await mediumHandler.resolve('https://medium.com/tag/javascript', {})).toHaveLength(0)
    })
  })
})

describe('mediumEnricher', () => {
  it('should return profile avatar from the user feed', async () => {
    const context = createContext({
      'https://medium.com/@alice/feed': createFeed(
        'https://cdn-images-1.medium.com/fit/c/150/150/1*abc123.jpeg',
      ),
    })
    const ref = createRef('https://medium.com/@alice', '@alice')
    const expected = ['https://cdn-images-1.medium.com/fit/c/150/150/1*abc123.jpeg']

    expect(await mediumEnricher(ref, context)).toEqual(expected)
  })

  it('should return publication icon from the publication feed', async () => {
    const context = createContext({
      'https://medium.com/feed/the-startup': createFeed(
        'https://cdn-images-1.medium.com/fit/c/150/150/0*def456.jpeg',
      ),
    })
    const ref = createRef('https://medium.com/the-startup', 'the-startup')
    const expected = ['https://cdn-images-1.medium.com/fit/c/150/150/0*def456.jpeg']

    expect(await mediumEnricher(ref, context)).toEqual(expected)
  })

  it('should return the avatar from the feed on a subdomain', async () => {
    const context = createContext({
      'https://alice.medium.com/feed': createFeed(
        'https://cdn-images-1.medium.com/fit/c/150/150/0*ghi789.jpeg',
      ),
    })
    const ref = createRef('https://alice.medium.com/', 'alice')
    const expected = ['https://cdn-images-1.medium.com/fit/c/150/150/0*ghi789.jpeg']

    expect(await mediumEnricher(ref, context)).toEqual(expected)
  })

  it('should return undefined for a ref of another platform', async () => {
    const ref: DiscoverRef = {
      platform: 'bluesky',
      id: 'alice',
      url: 'https://example.com/profile/alice',
    }

    expect(await mediumEnricher(ref, createContext({}))).toBeUndefined()
  })
  it('should return empty array for a ref url that names no feed', async () => {
    const ref = createRef('https://medium.com/tag/javascript', 'javascript')

    expect(await mediumEnricher(ref, createContext({}))).toHaveLength(0)
  })

  it('should return empty array for the generic wordmark', async () => {
    const context = createContext({
      'https://medium.com/feed/design-bootcamp': createFeed(
        'https://cdn-images-1.medium.com/proxy/1*TGH72Nnw24QL3iV9IOm4VA.png',
      ),
    })
    const ref = createRef('https://medium.com/design-bootcamp', 'design-bootcamp')

    expect(await mediumEnricher(ref, context)).toHaveLength(0)
  })

  it('should return empty array for the generic wordmark in a square crop', async () => {
    const context = createContext({
      'https://medium.com/feed/design-bootcamp': createFeed(
        'https://cdn-images-1.medium.com/fit/c/150/150/1*TGH72Nnw24QL3iV9IOm4VA.png',
      ),
    })
    const ref = createRef('https://medium.com/design-bootcamp', 'design-bootcamp')

    expect(await mediumEnricher(ref, context)).toHaveLength(0)
  })

  it('should keep an image the favicon table does not read', async () => {
    const context = createContext({
      'https://medium.com/feed/the-startup': createFeed(
        'https://cdn-images-1.medium.com/fit/c/300/100/0*def456.jpeg',
      ),
    })
    const ref = createRef('https://medium.com/the-startup', 'the-startup')
    const expected = ['https://cdn-images-1.medium.com/fit/c/300/100/0*def456.jpeg']

    expect(await mediumEnricher(ref, context)).toEqual(expected)
  })

  it('should return empty array when the feed has no image', async () => {
    const context = createContext({
      'https://medium.com/@alice/feed': createFeed(),
    })
    const ref = createRef('https://medium.com/@alice', '@alice')

    expect(await mediumEnricher(ref, context)).toHaveLength(0)
  })

  it('should reject when the feed is invalid', () => {
    const context = createContext({
      'https://medium.com/@alice/feed': '<html><body>Not Found</body></html>',
    })
    const ref = createRef('https://medium.com/@alice', '@alice')
    const throwing = () => mediumEnricher(ref, context)

    expect(throwing()).rejects.toThrow('Unrecognized feed format')
  })

  it('should reject when fetch throws', () => {
    const fetchFn: FetchFn = () => {
      throw new Error('Network error')
    }
    const ref = createRef('https://medium.com/@alice', '@alice')
    const throwing = () => mediumEnricher(ref, { fetchFn })

    expect(throwing()).rejects.toThrow('Network error')
  })

  it('should reject when the response is not 2xx', () => {
    const ref = createRef('https://medium.com/@alice', '@alice')
    const throwing = () => mediumEnricher(ref, createContext({}))
    const expected = 'Unexpected status 404 from https://medium.com/@alice/feed'

    expect(throwing()).rejects.toThrow(expected)
  })
})
