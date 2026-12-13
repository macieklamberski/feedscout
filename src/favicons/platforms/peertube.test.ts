import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { peertubeEnricher, peertubeHandler } from './peertube.js'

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
  return { platform: 'peertube', id, url }
}

const peertubeHeaders = new Headers({ 'x-powered-by': 'PeerTube' })

const channelAvatars = JSON.stringify({
  name: 'news',
  avatars: [
    { width: 48, height: 48, path: '/lazy-static/avatars/48.png' },
    { width: 120, height: 120, path: '/lazy-static/avatars/120.png' },
    { width: 600, height: 600, path: '/lazy-static/avatars/600.png' },
    { width: 1500, height: 1500, path: '/lazy-static/avatars/1500.png' },
  ],
})

describe('peertubeHandler', () => {
  describe('match', () => {
    it('should match channel page with PeerTube header', () => {
      const isMatch = peertubeHandler.match('https://example.com/c/news', {
        headers: peertubeHeaders,
      })

      expect(isMatch).toBe(true)
    })

    it('should not match video page with PeerTube header', () => {
      const isMatch = peertubeHandler.match('https://example.com/w/abc123', {
        headers: peertubeHeaders,
      })

      expect(isMatch).toBe(false)
    })

    it('should not match channel page without PeerTube header', () => {
      const headers = new Headers({ 'x-powered-by': 'Express' })

      expect(peertubeHandler.match('https://example.com/c/news', { headers })).toBe(false)
    })

    it('should not match without headers', () => {
      expect(peertubeHandler.match('https://example.com/c/news')).toBe(false)
    })
  })

  describe('resolve', () => {
    describe('happy paths', () => {
      it('should resolve channel avatar from og:image', () => {
        const value = `
          <meta
            property="og:image"
            content="https://example.com/lazy-static/avatars/abc.png"
          />
        `
        const expected = [{ uri: 'https://example.com/lazy-static/avatars/abc.png' }]

        expect(peertubeHandler.resolve('https://example.com/c/news', { content: value })).toEqual(
          expected,
        )
      })

      it('should resolve account avatar from og:image', () => {
        const value = `
          <meta
            property="og:image"
            content="https://example.com/lazy-static/avatars/def.jpg"
          />
        `
        const expected = [{ uri: 'https://example.com/lazy-static/avatars/def.jpg' }]

        expect(peertubeHandler.resolve('https://example.com/a/alice', { content: value })).toEqual(
          expected,
        )
      })

      it('should drop the query from an og:image avatar', () => {
        const value = `
          <meta
            property="og:image"
            content="https://example.com/lazy-static/avatars/abc.png?v=2"
          />
        `
        const expected = [{ uri: 'https://example.com/lazy-static/avatars/abc.png' }]

        expect(peertubeHandler.resolve('https://example.com/c/news', { content: value })).toEqual(
          expected,
        )
      })

      it('should return a channel ref without content', () => {
        const value = 'https://example.com/c/news'
        const expected = [createRef(value, 'c/news')]

        expect(peertubeHandler.resolve(value)).toEqual(expected)
      })

      it('should return an account ref without content', () => {
        const value = 'https://example.com/a/alice'
        const expected = [createRef(value, 'a/alice')]

        expect(peertubeHandler.resolve(value)).toEqual(expected)
      })
    })

    describe('sad paths', () => {
      it('should return empty array for a video page', () => {
        expect(peertubeHandler.resolve('https://example.com/w/abc123')).toHaveLength(0)
      })
    })

    describe('edge cases', () => {
      it('should return a ref without og:image', () => {
        const value = 'https://example.com/c/news'
        const expected = [createRef(value, 'c/news')]

        expect(peertubeHandler.resolve(value, { content: '<html></html>' })).toEqual(expected)
      })
    })
  })
})

describe('peertubeEnricher', () => {
  describe('happy paths', () => {
    it('should resolve channel avatar from API', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': channelAvatars,
      })
      const ref = createRef('https://example.com/c/news', 'c/news')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com/lazy-static/avatars/1500.png',
      ])
    })

    it('should resolve the avatar path through resolveUrlFn', async () => {
      const ref = createRef('https://example.com/c/news', 'c/news')
      const context: FaviconEnricherContext = {
        ...createContext({ 'https://example.com/api/v1/video-channels/news': channelAvatars }),
        resolveUrlFn: (url, baseUrl) => {
          return resolveUrl(
            url,
            baseUrl?.replace('https://example.com/', 'https://cdn.example.com/'),
          )
        },
      }
      const expected = ['https://cdn.example.com/lazy-static/avatars/1500.png']

      expect(await peertubeEnricher(ref, context)).toEqual(expected)
    })

    it('should resolve account avatar from API', async () => {
      const context = createContext({
        'https://example.com/api/v1/accounts/alice': channelAvatars,
      })
      const ref = createRef('https://example.com/a/alice', 'a/alice')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com/lazy-static/avatars/1500.png',
      ])
    })

    it('should keep a plus in the name as written', async () => {
      const context = createContext({
        'https://example.com/api/v1/accounts/alice+bob': channelAvatars,
      })
      const ref = createRef('https://example.com/a/alice+bob', 'a/alice+bob')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com/lazy-static/avatars/1500.png',
      ])
    })
  })

  describe('sad paths', () => {
    it('should return undefined for a ref of another platform', async () => {
      const ref: DiscoverRef = {
        platform: 'mastodon',
        id: 'user',
        url: 'https://example.com/@user',
      }

      expect(await peertubeEnricher(ref, createContext({}))).toBeUndefined()
    })

    it('should return undefined for a ref whose url does not parse', async () => {
      const value = createRef('http://[', 'c/news')

      expect(await peertubeEnricher(value, createContext({}))).toBeUndefined()
    })

    it('should return empty array for a ref URL that names no channel or account', async () => {
      const ref = createRef('https://example.com/w/abc123', 'c/news')

      expect(await peertubeEnricher(ref, createContext({}))).toHaveLength(0)
    })

    it('should return empty array when API has no avatars', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': JSON.stringify({ avatars: [] }),
      })
      const ref = createRef('https://example.com/c/news', 'c/news')

      expect(await peertubeEnricher(ref, context)).toHaveLength(0)
    })

    it('should return empty array when API response lacks avatars field', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': JSON.stringify({ name: 'news' }),
      })
      const ref = createRef('https://example.com/c/news', 'c/news')

      expect(await peertubeEnricher(ref, context)).toHaveLength(0)
    })

    it('should return empty array when avatars have empty paths', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': JSON.stringify({
          avatars: [{ width: 600, path: '' }],
        }),
      })
      const ref = createRef('https://example.com/c/news', 'c/news')

      expect(await peertubeEnricher(ref, context)).toHaveLength(0)
    })

    it('should reject when API returns invalid JSON', () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': 'not json',
      })
      const ref = createRef('https://example.com/c/news', 'c/news')
      const throwing = () => peertubeEnricher(ref, context)

      expect(throwing()).rejects.toThrow('JSON Parse error: Unexpected identifier "not"')
    })

    it('should reject when fetch throws', () => {
      const fetchFn: FetchFn = () => {
        throw new Error('Network error')
      }
      const ref = createRef('https://example.com/c/news', 'c/news')
      const throwing = () => peertubeEnricher(ref, { fetchFn })

      expect(throwing()).rejects.toThrow('Network error')
    })

    it('should reject when the response is not 2xx', () => {
      const ref = createRef('https://example.com/c/news', 'c/news')
      const throwing = () => peertubeEnricher(ref, createContext({}))
      const expected = 'Unexpected status 404 from https://example.com/api/v1/video-channels/news'

      expect(throwing()).rejects.toThrow(expected)
    })
  })
  describe('edge cases', () => {
    it('should pick 600 width avatar when 1500 is missing', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': JSON.stringify({
          avatars: [
            { width: 120, path: '/lazy-static/avatars/120.png' },
            { width: 600, path: '/lazy-static/avatars/600.png' },
          ],
        }),
      })
      const ref = createRef('https://example.com/c/news', 'c/news')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com/lazy-static/avatars/600.png',
      ])
    })

    it('should pick the largest avatar when only small ones exist', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news': JSON.stringify({
          avatars: [
            { width: 48, path: '/lazy-static/avatars/48.png' },
            { width: 120, path: '/lazy-static/avatars/120.png' },
          ],
        }),
      })
      const ref = createRef('https://example.com/c/news', 'c/news')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com/lazy-static/avatars/120.png',
      ])
    })

    it('should resolve remote channel through the local instance API', async () => {
      const context = createContext({
        'https://example.com/api/v1/video-channels/news@example.org': channelAvatars,
      })
      const ref = createRef('https://example.com/c/news@example.org', 'c/news@example.org')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com/lazy-static/avatars/1500.png',
      ])
    })

    it('should keep the port of the instance origin', async () => {
      const context = createContext({
        'https://example.com:8443/api/v1/accounts/alice': channelAvatars,
      })
      const ref = createRef('https://example.com:8443/a/alice', 'a/alice')

      expect(await peertubeEnricher(ref, context)).toEqual([
        'https://example.com:8443/lazy-static/avatars/1500.png',
      ])
    })
  })
})
