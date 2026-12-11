import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { TeletypeUrl } from './teletype.js'
import { parseTeletypeUrl, teletypeHandler } from './teletype.js'

describe('parseTeletypeUrl', () => {
  it('should return the username for a blog page', () => {
    const expected: TeletypeUrl = { kind: 'blog', username: 'alice' }

    expect(parseTeletypeUrl('https://teletype.in/@alice')).toEqual(expected)
  })

  it('should return undefined for a malformed encoded username', () => {
    expect(parseTeletypeUrl('https://teletype.in/@%E0%A4%A')).toBeUndefined()
  })

  it('should return undefined for paths without @ prefix', () => {
    expect(parseTeletypeUrl('https://teletype.in/')).toBeUndefined()
    expect(parseTeletypeUrl('https://teletype.in/about')).toBeUndefined()
    expect(parseTeletypeUrl('https://teletype.in/rss/alice')).toBeUndefined()
  })
})

describe('teletypeHandler', () => {
  describe('match', () => {
    it('should match a blog page', () => {
      expect(teletypeHandler.match('https://teletype.in/@alice')).toBe(true)
    })

    it('should not match the home page', () => {
      expect(teletypeHandler.match('https://teletype.in/')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the RSS and Atom feeds for a blog', () => {
      const value = 'https://teletype.in/@alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://teletype.in/rss/alice',
          hint: { key: 'teletype:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://teletype.in/atom/alice',
          hint: { key: 'teletype:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(teletypeHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://teletype.in/@alice+bob'
      const expected: DiscoverUriEntry = {
        uri: 'https://teletype.in/rss/alice+bob',
        hint: { key: 'teletype:posts', label: 'Posts', format: 'rss' },
      }
      const [postsFeed] = await teletypeHandler.resolve(value)

      expect(postsFeed).toEqual(expected)
    })

    it('should return empty array for paths without @ prefix', () => {
      expect(teletypeHandler.resolve('https://teletype.in/about')).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for an RSS feed', () => {
      const value = 'https://teletype.in/rss/bob'
      const expected: DiscoverUriHint = { key: 'teletype:posts', label: 'Posts', format: 'rss' }

      expect(teletypeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an RSS feed as itself', async () => {
      const value = 'https://teletype.in/rss/bob'
      const options = {
        ...defaultPlatformOptions,
        handlers: [teletypeHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'teletype:posts', label: 'Posts', format: 'rss' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
