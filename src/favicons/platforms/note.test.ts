import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../../common/types.js'
import type { FaviconEnricherContext } from '../types.js'
import { noteEnricher, noteHandler } from './note.js'

const createContext = (responses: Record<string, string>): FaviconEnricherContext => {
  const fetchFn: FetchFn = async (url) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: url in responses ? 200 : 404,
  })

  return { fetchFn }
}

const avatarUrl =
  'https://assets.st-note.com/production/uploads/images/1234/profile_abc.png?fit=bounds&format=jpeg&quality=85&width=330'
const defaultAvatarUrls = [
  'https://assets.st-note.com/poc-image/manual/preset_user_image/production/ic0567a0e070c.jpg',
  'https://d2l930y2yx77uc.cloudfront.net/assets/default/default_profile_1-9b784003abbac36db44620c7f48629787caea4d53ae4e4f1b710aed18e204e23.png',
]
const profileContent = `<script>self.__next_f.push([1,"{\\"urlname\\":\\"alice\\",\\"profileImageUrl\\":\\"https://assets.st-note.com/production/uploads/images/1234/profile_abc.png?fit=bounds\\u0026format=jpeg\\u0026quality=85\\u0026width=330\\"}"])</script>`

describe('noteHandler', () => {
  describe('match', () => {
    it('should match profile URLs', () => {
      expect(noteHandler.match('https://note.com/alice')).toBe(true)
    })

    it('should not match hashtag pages', () => {
      expect(noteHandler.match('https://note.com/hashtag/design')).toBe(false)
    })
  })

  describe('resolve', () => {
    describe('happy paths', () => {
      it('should return avatar from profile page payload', () => {
        const expected = [{ uri: avatarUrl }]

        expect(noteHandler.resolve('https://note.com/alice', { content: profileContent })).toEqual(
          expected,
        )
      })

      it('should return a ref when content is absent', () => {
        const value = 'https://note.com/alice'
        const expected = [{ platform: 'note', id: 'alice', url: value }]

        expect(noteHandler.resolve(value)).toEqual(expected)
      })

      it('should return a ref when page has no payload', () => {
        const value = 'https://note.com/alice'
        const expected = [{ platform: 'note', id: 'alice', url: value }]

        expect(noteHandler.resolve(value, { content: '<html></html>' })).toEqual(expected)
      })
    })

    describe('sad paths', () => {
      it('should return a ref when profileImageUrl is not valid JSON', () => {
        const value = 'https://note.com/alice'
        const content = '{\\"profileImageUrl\\":\\"https://example.com/\tprofile.png\\"}'
        const expected = [{ platform: 'note', id: 'alice', url: value }]

        expect(noteHandler.resolve(value, { content })).toEqual(expected)
      })

      it.each(defaultAvatarUrls)('should return empty array for default image %s', (value) => {
        const content = `<script>self.__next_f.push([1,"{\\"profileImageUrl\\":\\"${value}\\"}"])</script>`

        expect(noteHandler.resolve('https://note.com/alice', { content })).toHaveLength(0)
      })

      it('should return empty array for hashtag pages', () => {
        expect(noteHandler.resolve('https://note.com/hashtag/design')).toHaveLength(0)
      })
    })

    describe('edge cases', () => {
      it('should ignore page payload on magazine pages', () => {
        const value = 'https://note.com/alice/m/m1861fae39074'
        const expected = [{ platform: 'note', id: 'alice', url: value }]

        expect(noteHandler.resolve(value, { content: profileContent })).toEqual(expected)
      })

      it('should return a ref with the owner for article pages, ignoring the payload', () => {
        const value = 'https://note.com/alice/n/n1234567890ab'
        const expected = [{ platform: 'note', id: 'alice', url: value }]

        expect(noteHandler.resolve(value, { content: profileContent })).toEqual(expected)
      })
    })
  })
})

describe('noteEnricher', () => {
  const ref: DiscoverRef = { platform: 'note', id: 'alice', url: 'https://note.com/alice' }

  it('should return avatar from creators API', async () => {
    const context = createContext({
      'https://note.com/api/v2/creators/alice': JSON.stringify({
        data: { urlname: 'alice', profileImageUrl: avatarUrl },
      }),
    })

    expect(await noteEnricher(ref, context)).toEqual([avatarUrl])
  })

  it('should keep a plus in the username as written', async () => {
    const context = createContext({
      'https://note.com/api/v2/creators/alice+bob': JSON.stringify({
        data: { urlname: 'alice+bob', profileImageUrl: avatarUrl },
      }),
    })
    const value: DiscoverRef = { ...ref, id: 'alice+bob', url: 'https://note.com/alice+bob' }

    expect(await noteEnricher(value, context)).toEqual([avatarUrl])
  })

  it('should return undefined for a ref of another platform', async () => {
    const otherRef: DiscoverRef = {
      platform: 'mastodon',
      id: 'alice',
      url: 'https://example.com/@alice',
    }

    expect(await noteEnricher(otherRef, createContext({}))).toBeUndefined()
  })
  it('should return empty array for a ref without a username', async () => {
    const value: DiscoverRef = { ...ref, id: '' }

    expect(await noteEnricher(value, createContext({}))).toHaveLength(0)
  })

  it('should return empty array when profileImageUrl is absent', async () => {
    const context = createContext({
      'https://note.com/api/v2/creators/alice': JSON.stringify({ data: {} }),
    })

    expect(await noteEnricher(ref, context)).toHaveLength(0)
  })

  it.each(defaultAvatarUrls)('should return empty array for default image %s', async (value) => {
    const context = createContext({
      'https://note.com/api/v2/creators/alice': JSON.stringify({
        data: { urlname: 'alice', profileImageUrl: value },
      }),
    })

    expect(await noteEnricher(ref, context)).toHaveLength(0)
  })

  it('should return empty array when creator is not found', async () => {
    const context = createContext({
      'https://note.com/api/v2/creators/alice': JSON.stringify({
        data: 'リソースが見つかりません',
      }),
    })

    expect(await noteEnricher(ref, context)).toHaveLength(0)
  })

  it('should reject when API returns invalid JSON', () => {
    const context = createContext({
      'https://note.com/api/v2/creators/alice': 'not json',
    })
    const throwing = () => noteEnricher(ref, context)

    expect(throwing()).rejects.toThrow('JSON Parse error: Unexpected identifier "not"')
  })

  it('should reject when fetch throws', () => {
    const fetchFn: FetchFn = () => {
      throw new Error('Network error')
    }
    const throwing = () => noteEnricher(ref, { fetchFn })

    expect(throwing()).rejects.toThrow('Network error')
  })

  it('should reject when the response is not 2xx', () => {
    const throwing = () => noteEnricher(ref, createContext({}))
    const expected = 'Unexpected status 404 from https://note.com/api/v2/creators/alice'

    expect(throwing()).rejects.toThrow(expected)
  })
})
