import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { lemmyEnricher, lemmyHandler } from './lemmy.js'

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
  return { platform: 'lemmy', id, url }
}

const lemmyHtml = '<html><body class="lemmy-site"></body></html>'
const lemmyHeaders = new Headers({ 'x-powered-by': 'Lemmy' })
const communityApiUrl = 'https://example.com/api/v3/community?name=technology'
const userApiUrl = 'https://example.com/api/v3/user?username=alice&limit=1'

describe('lemmyHandler', () => {
  describe('match', () => {
    it('should match community page with Lemmy HTML', () => {
      expect(lemmyHandler.match('https://example.com/c/technology', { content: lemmyHtml })).toBe(
        true,
      )
    })

    it('should match community page with Lemmy header', () => {
      const isMatch = lemmyHandler.match('https://example.com/c/technology', {
        headers: lemmyHeaders,
      })

      expect(isMatch).toBe(true)
    })

    it('should not match community page without Lemmy markers', () => {
      const isMatch = lemmyHandler.match('https://example.com/c/technology', {
        content: '<html></html>',
      })

      expect(isMatch).toBe(false)
    })

    it('should not match community page with other headers', () => {
      const headers = new Headers({ 'x-powered-by': 'Express' })

      expect(lemmyHandler.match('https://example.com/c/technology', { headers })).toBe(false)
    })

    it('should not match home page', () => {
      expect(lemmyHandler.match('https://example.com/', { content: lemmyHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    describe('happy paths', () => {
      it('should resolve community icon from og:image', () => {
        const value = `
          <meta
            property="og:image"
            content="https://example.com/pictrs/image/community.png"
          >
        `
        const expected = [{ uri: 'https://example.com/pictrs/image/community.png' }]

        const entries = lemmyHandler.resolve('https://example.com/c/technology', { content: value })

        expect(entries).toEqual(expected)
      })

      it('should return a community ref without content', () => {
        const url = 'https://example.com/c/technology'
        const expected = [createRef(url, 'c/technology')]

        expect(lemmyHandler.resolve(url, {})).toEqual(expected)
      })

      it('should return a user ref without content', () => {
        const url = 'https://example.com/u/alice'
        const expected = [createRef(url, 'u/alice')]

        expect(lemmyHandler.resolve(url, {})).toEqual(expected)
      })
    })

    describe('edge cases', () => {
      it('should return a ref when page has no og:image', () => {
        const url = 'https://example.com/c/technology'
        const expected = [createRef(url, 'c/technology')]

        expect(lemmyHandler.resolve(url, { content: lemmyHtml })).toEqual(expected)
      })
    })

    describe('sad paths', () => {
      it('should return empty array for a page without a community or user', () => {
        expect(lemmyHandler.resolve('https://example.com/', { content: lemmyHtml })).toHaveLength(0)
      })
    })
  })
})

describe('lemmyEnricher', () => {
  describe('happy paths', () => {
    it('should resolve community icon from API', async () => {
      const context = createContext({
        [communityApiUrl]: JSON.stringify({
          community_view: {
            community: { icon: 'https://example.com/pictrs/image/community.png' },
          },
        }),
      })
      const ref = createRef('https://example.com/c/technology', 'c/technology')

      expect(await lemmyEnricher(ref, context)).toEqual([
        'https://example.com/pictrs/image/community.png',
      ])
    })

    it('should resolve user avatar from API', async () => {
      const context = createContext({
        [userApiUrl]: JSON.stringify({
          person_view: {
            person: { avatar: 'https://example.com/pictrs/image/avatar.jpeg' },
          },
        }),
      })
      const ref = createRef('https://example.com/u/alice', 'u/alice')

      expect(await lemmyEnricher(ref, context)).toEqual([
        'https://example.com/pictrs/image/avatar.jpeg',
      ])
    })
  })

  describe('sad paths', () => {
    it('should return undefined for a ref of another platform', async () => {
      const ref: DiscoverRef = {
        platform: 'mastodon',
        id: 'alice',
        url: 'https://example.com/@alice',
      }

      expect(await lemmyEnricher(ref, createContext({}))).toBeUndefined()
    })

    it('should return empty array for a ref url that does not parse', async () => {
      const value = createRef('http://[', 'c/technology')

      expect(await lemmyEnricher(value, createContext({}))).toHaveLength(0)
    })

    it('should return empty array for a ref url with no community or user', async () => {
      const ref = createRef('https://example.com/post/123', 'x/technology')

      expect(await lemmyEnricher(ref, createContext({}))).toHaveLength(0)
    })

    it('should return empty array when community has no icon', async () => {
      const context = createContext({
        [communityApiUrl]: JSON.stringify({
          community_view: { community: { name: 'technology' } },
        }),
      })
      const ref = createRef('https://example.com/c/technology', 'c/technology')

      expect(await lemmyEnricher(ref, context)).toHaveLength(0)
    })

    it('should return empty array when user has no avatar', async () => {
      const context = createContext({
        [userApiUrl]: JSON.stringify({ person_view: { person: { name: 'alice' } } }),
      })
      const ref = createRef('https://example.com/u/alice', 'u/alice')

      expect(await lemmyEnricher(ref, context)).toHaveLength(0)
    })

    it('should reject when API returns invalid JSON', () => {
      const context = createContext({ [communityApiUrl]: 'not json' })
      const ref = createRef('https://example.com/c/technology', 'c/technology')
      const throwing = () => lemmyEnricher(ref, context)

      expect(throwing()).rejects.toThrow('JSON Parse error: Unexpected identifier "not"')
    })

    it('should reject when fetch throws', () => {
      const fetchFn: FetchFn = () => {
        throw new Error('Network error')
      }
      const ref = createRef('https://example.com/c/technology', 'c/technology')
      const throwing = () => lemmyEnricher(ref, { fetchFn })

      expect(throwing()).rejects.toThrow('Network error')
    })

    it('should reject when the response is not 2xx', () => {
      const ref = createRef('https://example.com/c/technology', 'c/technology')
      const throwing = () => lemmyEnricher(ref, createContext({}))
      const expected =
        'Unexpected status 404 from https://example.com/api/v3/community?name=technology'

      expect(throwing()).rejects.toThrow(expected)
    })
  })

  describe('edge cases', () => {
    it('should resolve federated community through the local instance API', async () => {
      const context = createContext({
        'https://example.com/api/v3/community?name=rust@example.net': JSON.stringify({
          community_view: {
            community: { icon: 'https://example.net/pictrs/image/rust.png' },
          },
        }),
      })
      const ref = createRef('https://example.com/c/rust@example.net', 'c/rust@example.net')

      expect(await lemmyEnricher(ref, context)).toEqual([
        'https://example.net/pictrs/image/rust.png',
      ])
    })

    it('should resolve federated user through the local instance API', async () => {
      const context = createContext({
        'https://example.com/api/v3/user?username=alice@example.net&limit=1': JSON.stringify({
          person_view: {
            person: { avatar: 'https://example.net/pictrs/image/alice.png' },
          },
        }),
      })
      const ref = createRef('https://example.com/u/alice@example.net', 'u/alice@example.net')

      expect(await lemmyEnricher(ref, context)).toEqual([
        'https://example.net/pictrs/image/alice.png',
      ])
    })
  })
})
