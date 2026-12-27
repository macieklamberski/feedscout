import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { velogEnricher, velogHandler } from './velog.js'

const createContext = (responses: Record<string, string>): FaviconEnricherContext => {
  const fetchFn: FetchFn = async (url) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: url in responses ? 200 : 404,
  })

  return { fetchFn }
}

const createResponse = (thumbnail: unknown): string => {
  return JSON.stringify({ data: { user: { profile: { thumbnail } } } })
}

const apiUrl =
  'https://v3.velog.io/graphql?query={user(input:{username:%22alice%22}){profile{thumbnail}}}'

const ref: DiscoverRef = {
  platform: 'velog',
  id: 'alice',
  url: 'https://velog.io/@alice',
}

const squareAvatar =
  'https://velog.velcdn.com/cdn-cgi/image/width=256,height=256,fit=cover/images/alice/profile/0f3c/avatar.png'

const profileHtml = `
  <div class="UserProfile_left__NbH_X">
    <img
      alt="profile"
      fetchPriority="high"
      width="128"
      height="128"
      src="https://images.velog.io/images/alice/profile/0f3c/avatar.png"
    />
  </div>
`

const placeholderHtml = `
  <img
    alt="profile"
    src="https://velog.velcdn.com/images/user-thumbnail.png"
  />
`

const otherHostHtml = `
  <img
    alt="profile"
    src="https://example.com/images/alice/profile/0f3c/avatar.png"
  />
`

describe('velogHandler', () => {
  describe('match', () => {
    it('should match profile URLs', () => {
      expect(velogHandler.match('https://velog.io/@alice')).toBe(true)
    })

    it('should not match the home page', () => {
      expect(velogHandler.match('https://velog.io/')).toBe(false)
    })
  })

  describe('resolve', () => {
    describe('happy paths', () => {
      it('should return square avatar from profile page HTML', async () => {
        const expected = [{ uri: squareAvatar }]

        const entries = await velogHandler.resolve('https://velog.io/@alice', {
          content: profileHtml,
        })

        expect(entries).toEqual(expected)
      })

      it('should return square avatar from unquoted attributes', async () => {
        const content = `
          <img
            alt=profile
            src=https://images.velog.io/images/alice/profile/0f3c/avatar.png
          />
        `
        const expected = [{ uri: squareAvatar }]

        expect(await velogHandler.resolve('https://velog.io/@alice', { content })).toEqual(expected)
      })

      it('should return square avatar for an alt in another case', async () => {
        const content = `
          <img
            alt="Profile"
            src="https://images.velog.io/images/alice/profile/0f3c/avatar.png"
          />
        `
        const expected = [{ uri: squareAvatar }]

        expect(await velogHandler.resolve('https://velog.io/@alice', { content })).toEqual(expected)
      })

      it('should return a ref when content is absent', async () => {
        const value = 'https://velog.io/@alice/series'
        const expected = [{ platform: 'velog', id: 'alice', url: value }]

        expect(await velogHandler.resolve(value)).toEqual(expected)
      })

      it('should return a ref when HTML has no profile image', async () => {
        const value = 'https://velog.io/@alice'
        const content = '<html><body></body></html>'
        const expected = [{ platform: 'velog', id: 'alice', url: value }]

        expect(await velogHandler.resolve(value, { content })).toEqual(expected)
      })
    })

    describe('sad paths', () => {
      it('should return empty array for the home page', async () => {
        const entries = await velogHandler.resolve('https://velog.io/', { content: profileHtml })

        expect(entries).toHaveLength(0)
      })
    })

    describe('edge cases', () => {
      it('should return a ref instead of the placeholder image', async () => {
        const value = 'https://velog.io/@alice'
        const expected = [{ platform: 'velog', id: 'alice', url: value }]

        expect(await velogHandler.resolve(value, { content: placeholderHtml })).toEqual(expected)
      })

      it('should return a ref instead of a protocol-relative placeholder image', async () => {
        const value = 'https://velog.io/@alice'
        const content = placeholderHtml.replace('https://', '//')
        const expected = [{ platform: 'velog', id: 'alice', url: value }]

        expect(await velogHandler.resolve(value, { content })).toEqual(expected)
      })

      it('should keep an image on another host as it is', async () => {
        const value = 'https://velog.io/@alice'
        const expected = [{ uri: 'https://example.com/images/alice/profile/0f3c/avatar.png' }]

        expect(await velogHandler.resolve(value, { content: otherHostHtml })).toEqual(expected)
      })
    })
  })
})

describe('velogEnricher', () => {
  it('should return square avatar from the GraphQL API', async () => {
    const context = createContext({
      [apiUrl]: createResponse('https://images.velog.io/images/alice/profile/0f3c/avatar.png'),
    })

    expect(await velogEnricher(ref, context)).toEqual([squareAvatar])
  })

  it('should return square avatar for a thumbnail under the profiles path', async () => {
    const context = createContext({
      [apiUrl]: createResponse('https://velog.velcdn.com/profiles/alice/thumbnail/0f3c.png'),
    })
    const expected = [
      'https://velog.velcdn.com/cdn-cgi/image/width=256,height=256,fit=cover/profiles/alice/thumbnail/0f3c.png',
    ]

    expect(await velogEnricher(ref, context)).toEqual(expected)
  })

  it('should return empty array for a ref with no username', async () => {
    const value: DiscoverRef = { ...ref, id: '' }

    expect(await velogEnricher(value, createContext({}))).toHaveLength(0)
  })

  it('should return undefined for a ref of another platform', async () => {
    const otherRef: DiscoverRef = {
      platform: 'mastodon',
      id: 'alice',
      url: 'https://example.com/@alice',
    }

    expect(await velogEnricher(otherRef, createContext({}))).toBeUndefined()
  })

  it('should return empty array for the placeholder thumbnail', async () => {
    const context = createContext({
      [apiUrl]: createResponse('https://velog.velcdn.com/images/user-thumbnail.png'),
    })

    expect(await velogEnricher(ref, context)).toHaveLength(0)
  })

  it('should keep a thumbnail on another host as it is', async () => {
    const context = createContext({
      [apiUrl]: createResponse('https://example.com/images/alice/profile/0f3c/avatar.png'),
    })
    const expected = ['https://example.com/images/alice/profile/0f3c/avatar.png']

    expect(await velogEnricher(ref, context)).toEqual(expected)
  })

  it('should keep a thumbnail outside the images path as it is', async () => {
    const context = createContext({
      [apiUrl]: createResponse('https://velog.velcdn.com/static/alice/avatar.png'),
    })
    const expected = ['https://velog.velcdn.com/static/alice/avatar.png']

    expect(await velogEnricher(ref, context)).toEqual(expected)
  })

  it('should return empty array when thumbnail is null', async () => {
    const context = createContext({ [apiUrl]: createResponse(null) })

    expect(await velogEnricher(ref, context)).toHaveLength(0)
  })

  it('should return empty array when user is unknown', async () => {
    const context = createContext({ [apiUrl]: JSON.stringify({ data: { user: null } }) })

    expect(await velogEnricher(ref, context)).toHaveLength(0)
  })

  it('should reject when API returns invalid JSON', () => {
    const context = createContext({ [apiUrl]: 'not json' })
    const throwing = () => velogEnricher(ref, context)

    expect(throwing()).rejects.toThrow('JSON Parse error: Unexpected identifier "not"')
  })

  it('should reject when fetch throws', () => {
    const fetchFn: FetchFn = () => {
      throw new Error('Network error')
    }
    const throwing = () => velogEnricher(ref, { fetchFn })

    expect(throwing()).rejects.toThrow('Network error')
  })

  it('should reject when the response is not 2xx', () => {
    const throwing = () => velogEnricher(ref, createContext({}))
    const expected =
      'Unexpected status 404 from https://v3.velog.io/graphql?query={user(input:{username:%22alice%22}){profile{thumbnail}}}'

    expect(throwing()).rejects.toThrow(expected)
  })
})
