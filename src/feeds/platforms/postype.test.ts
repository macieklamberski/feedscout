import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { PostypeUrl } from './postype.js'
import { parsePostypeUrl, postypeHandler } from './postype.js'

describe('parsePostypeUrl', () => {
  it('should return the channel for a channel page', () => {
    const expected: PostypeUrl = { kind: 'channel', channel: 'example' }

    expect(parsePostypeUrl('https://www.postype.com/@example')).toEqual(expected)
  })

  it('should return the channel for the bare host', () => {
    const expected: PostypeUrl = { kind: 'channel', channel: 'example' }

    expect(parsePostypeUrl('https://postype.com/@example')).toEqual(expected)
  })

  it('should return the post for a post page', () => {
    const expected: PostypeUrl = { kind: 'post', channel: 'example' }

    expect(parsePostypeUrl('https://www.postype.com/@example/post/23216701')).toEqual(expected)
  })

  it('should return the channel for a channel subdomain', () => {
    const expected: PostypeUrl = { kind: 'subdomain', channel: 'example' }

    expect(parsePostypeUrl('https://example.postype.com/')).toEqual(expected)
  })

  it('should return undefined for a bare at sign', () => {
    expect(parsePostypeUrl('https://www.postype.com/@')).toBeUndefined()
  })

  it('should return undefined for a page outside a channel', () => {
    expect(parsePostypeUrl('https://www.postype.com/explore')).toBeUndefined()
  })

  it('should return undefined for the main host root', () => {
    expect(parsePostypeUrl('https://www.postype.com/')).toBeUndefined()
  })

  it('should return undefined for a nested subdomain', () => {
    expect(parsePostypeUrl('https://a.b.postype.com')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parsePostypeUrl('https://example.com/@example')).toBeUndefined()
  })

  it('should return undefined for an invalid URL', () => {
    expect(parsePostypeUrl('not-a-url')).toBeUndefined()
  })
})

describe('postypeHandler', () => {
  describe('match', () => {
    it('should match a channel page', () => {
      expect(postypeHandler.match('https://www.postype.com/@example')).toBe(true)
    })

    it('should not match the main host without a channel path', () => {
      expect(postypeHandler.match('https://www.postype.com/')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the channel feed for a path form', () => {
      const value = 'https://www.postype.com/@example'
      const expected = [
        {
          uri: 'https://www.postype.com/@example/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a channel as the page writes it', async () => {
      const value = 'https://www.postype.com/@c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.postype.com/@c+plus/rss',
        hint: { key: 'postype:posts', label: 'Posts' },
      }
      const [postsFeed] = await postypeHandler.resolve(value)

      expect(postsFeed).toEqual(expected)
    })

    it('should return the channel feed for a post page', () => {
      const value = 'https://www.postype.com/@example/post/23216701'
      const expected = [
        {
          uri: 'https://www.postype.com/@example/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the channel feed for a subdomain form', () => {
      const value = 'https://example.postype.com/'
      const expected = [
        {
          uri: 'https://example.postype.com/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the channel feed under the page scheme for a subdomain opened over http', () => {
      const value = 'http://example.postype.com/'
      const expected = [
        {
          uri: 'http://example.postype.com/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(postypeHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for the main host root', () => {
      expect(postypeHandler.resolve('https://www.postype.com/')).toEqual([])
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for the subdomain feed', () => {
      const value = 'https://example.postype.com/rss'
      const expected: DiscoverUriHint = { key: 'postype:posts', label: 'Posts' }

      expect(postypeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the channel feed as itself', async () => {
      const value = 'https://www.postype.com/@example/rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [postypeHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.postype.com/@example/rss',
          hint: { key: 'postype:posts', label: 'Posts' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
