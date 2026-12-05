import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { parseWriteasUrl, type WriteasUrl, writeasHandler } from './writeas.js'

describe('parseWriteasUrl', () => {
  it('should return the tag for a tag page', () => {
    const expected: WriteasUrl = { kind: 'tag', username: 'alice', tag: 'writing' }

    expect(parseWriteasUrl('https://write.as/alice/tag:writing')).toEqual(expected)
  })

  it('should return the blog for a blog page', () => {
    const expected: WriteasUrl = { kind: 'blog', username: 'alice' }

    expect(parseWriteasUrl('https://write.as/alice')).toEqual(expected)
  })

  it('should return undefined for the root', () => {
    expect(parseWriteasUrl('https://write.as/')).toBeUndefined()
  })

  it('should return undefined for a dotted first segment', () => {
    expect(parseWriteasUrl('https://write.as/robots.txt')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseWriteasUrl('https://example.com/alice')).toBeUndefined()
  })
})

describe('writeasHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://write.as/alice'],
      [true, 'https://www.write.as/user'],
      [false, 'https://write.as'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(writeasHandler.match(url)).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(writeasHandler.match('not-a-url')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Write.as', () => {
      expect(writeasHandler.resolve('https://example.com/')).toEqual([])
    })

    it('should return feed URL for blog', () => {
      const value = 'https://write.as/alice'
      const expected = [
        {
          uri: 'https://write.as/alice/feed/',
          hint: { key: 'writeas:blog', label: 'Blog' },
        },
      ]

      expect(writeasHandler.resolve(value)).toEqual(expected)
    })

    it('should return feed URL regardless of subpath', () => {
      const value = 'https://write.as/alice/some-post-slug'
      const expected = [
        {
          uri: 'https://write.as/alice/feed/',
          hint: { key: 'writeas:blog', label: 'Blog' },
        },
      ]

      expect(writeasHandler.resolve(value)).toEqual(expected)
    })

    it('should return tag and blog feeds for tag page', () => {
      const value = 'https://write.as/alice/tag:reading'
      const expected = [
        {
          uri: 'https://write.as/alice/tag:reading/feed/',
          hint: { key: 'writeas:tag', label: 'Tag' },
        },
        {
          uri: 'https://write.as/alice/feed/',
          hint: { key: 'writeas:blog', label: 'Blog' },
        },
      ]

      expect(writeasHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a tag as the page writes it', async () => {
      const value = 'https://write.as/alice/tag:c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://write.as/alice/tag:c+plus/feed/',
        hint: { key: 'writeas:tag', label: 'Tag' },
      }
      const [tagFeed] = await writeasHandler.resolve(value)

      expect(tagFeed).toEqual(expected)
    })

    it('should return tag and blog feeds for tag page with a capitalized tag segment', () => {
      const value = 'https://write.as/alice/Tag:reading'
      const expected = [
        {
          uri: 'https://write.as/alice/tag:reading/feed/',
          hint: { key: 'writeas:tag', label: 'Tag' },
        },
        {
          uri: 'https://write.as/alice/feed/',
          hint: { key: 'writeas:blog', label: 'Blog' },
        },
      ]

      expect(writeasHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://write.as/'

      expect(writeasHandler.resolve(value)).toEqual([])
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a blog feed', () => {
      const value = 'https://write.as/quietquill/feed/'
      const expected: DiscoverUriHint = { key: 'writeas:blog', label: 'Blog' }

      expect(writeasHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a blog feed as itself', async () => {
      const value = 'https://write.as/quietquill/feed/'
      const hint: DiscoverUriHint = { key: 'writeas:blog', label: 'Blog' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [writeasHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
