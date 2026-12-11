import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { hatenaBookmarkEnricher, hatenaBookmarkHandler } from './hatenaBookmark.js'

const avatarUrl = 'https://cdn.profile-image.st-hatena.com/users/alice/profile_256x256.png'
const defaultAvatarUrl =
  'https://cdn.profile-image.st-hatena.com/default_profile_images/profile_256x256.png'

const ref: DiscoverRef = {
  platform: 'hatenaBookmark',
  id: 'alice',
  url: 'https://b.hatena.ne.jp/alice/',
}

// Maps a requested URL to the URL the response ends at, after redirects.
const createContext = (finalUrls: Record<string, string>): FaviconEnricherContext => {
  const fetchFn: FetchFn = async (url) => ({
    headers: new Headers(),
    body: '',
    url: finalUrls[url] ?? url,
    status: url in finalUrls ? 200 : 404,
  })

  return { fetchFn }
}

describe('hatenaBookmarkHandler', () => {
  describe('match', () => {
    it('should match user page URLs', () => {
      expect(hatenaBookmarkHandler.match('https://b.hatena.ne.jp/alice/', {})).toBe(true)
    })

    it('should not match category pages', () => {
      expect(hatenaBookmarkHandler.match('https://b.hatena.ne.jp/hotentry/it', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return a ref for a user page', async () => {
      expect(await hatenaBookmarkHandler.resolve('https://b.hatena.ne.jp/alice/', {})).toEqual([
        ref,
      ])
    })

    it('should return empty array for category pages', async () => {
      const value = 'https://b.hatena.ne.jp/hotentry/it'

      expect(await hatenaBookmarkHandler.resolve(value, {})).toHaveLength(0)
    })
  })
})

describe('hatenaBookmarkEnricher', () => {
  it('should return the avatar when it does not redirect to the default image', async () => {
    const context = createContext({ [avatarUrl]: avatarUrl })

    expect(await hatenaBookmarkEnricher(ref, context)).toEqual([avatarUrl])
  })

  it('should send a HEAD request for the avatar', async () => {
    let receivedMethod: string | undefined
    const fetchFn: FetchFn = (url, options) => {
      receivedMethod = options?.method

      return { headers: new Headers(), body: '', url, status: 200 }
    }

    await hatenaBookmarkEnricher(ref, { fetchFn })

    expect(receivedMethod).toBe('HEAD')
  })

  it('should return undefined for a ref of another platform', async () => {
    const otherRef: DiscoverRef = { platform: 'mastodon', id: 'alice', url: 'https://example.com' }

    expect(await hatenaBookmarkEnricher(otherRef, createContext({}))).toBeUndefined()
  })

  it('should return empty array when the avatar redirects to the default image', async () => {
    const context = createContext({ [avatarUrl]: defaultAvatarUrl })

    expect(await hatenaBookmarkEnricher(ref, context)).toHaveLength(0)
  })

  it('should return empty array for a ref with no username', async () => {
    const value: DiscoverRef = { ...ref, id: '' }

    expect(await hatenaBookmarkEnricher(value, createContext({}))).toHaveLength(0)
  })

  it('should return empty array when the avatar is not found', async () => {
    expect(await hatenaBookmarkEnricher(ref, createContext({}))).toHaveLength(0)
  })

  it('should reject when the avatar request fails with another status', () => {
    const fetchFn: FetchFn = (url) => {
      return { headers: new Headers(), body: '', url, status: 503 }
    }
    const throwing = () => hatenaBookmarkEnricher(ref, { fetchFn })

    expect(throwing()).rejects.toThrow('Unexpected status 503')
  })

  it('should reject when fetch throws', () => {
    const fetchFn: FetchFn = () => {
      throw new Error('Network error')
    }
    const throwing = () => hatenaBookmarkEnricher(ref, { fetchFn })

    expect(throwing()).rejects.toThrow('Network error')
  })
})
