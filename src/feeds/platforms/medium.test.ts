import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { mediumHandler, parseMediumUrl } from './medium.js'

describe('parseMediumUrl', () => {
  const singleLetterSegmentValues: Array<string> = [
    'https://medium.com/m/signin',
    'https://medium.com/p/3f6a1b2c4d5e',
  ]

  it.each(singleLetterSegmentValues)(
    'should return undefined for a single-letter first segment %s',
    (value) => {
      expect(parseMediumUrl(value)).toBeUndefined()
    },
  )
})

describe('mediumHandler', () => {
  describe('match', () => {
    it('should match a medium.com URL', () => {
      expect(mediumHandler.match('https://medium.com/@bob', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(mediumHandler.match('https://example.com/@bob', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return RSS feed URL for user profile', () => {
      const value = 'https://medium.com/@bob'
      const expected = [
        { uri: 'https://medium.com/@bob/feed', hint: { key: 'medium:posts', label: 'Posts' } },
      ]

      expect(mediumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://medium.com/@bob+smith'
      const expected: DiscoverUriEntry = {
        uri: 'https://medium.com/@bob+smith/feed',
        hint: { key: 'medium:posts', label: 'Posts' },
      }
      const [postsFeed] = await mediumHandler.resolve(value, {})

      expect(postsFeed).toEqual(expected)
    })

    it('should return RSS feed URL for publication', () => {
      const value = 'https://medium.com/towards-data-science'
      const expected = [
        {
          uri: 'https://medium.com/feed/towards-data-science',
          hint: { key: 'medium:publication', label: 'Publication' },
        },
      ]

      expect(mediumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for subdomain publication', () => {
      const value = 'https://alice.medium.com/some-article'
      const expected = [
        {
          uri: 'https://alice.medium.com/feed',
          hint: { key: 'medium:publication', label: 'Publication' },
        },
      ]

      expect(mediumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for tag page', () => {
      const value = 'https://medium.com/tag/javascript'
      const expected = [
        {
          uri: 'https://medium.com/feed/tag/javascript',
          hint: { key: 'medium:tag', label: 'Tag' },
        },
      ]

      expect(mediumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for publication tagged page', () => {
      const value = 'https://medium.com/towards-data-science/tagged/machine-learning'
      const expected = [
        {
          uri: 'https://medium.com/feed/towards-data-science/tagged/machine-learning',
          hint: { key: 'medium:tagged', label: 'Tagged' },
        },
      ]

      expect(mediumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for subdomain tagged page', () => {
      const value = 'https://alice.medium.com/tagged/engineering'
      const expected = [
        {
          uri: 'https://alice.medium.com/feed/tagged/engineering',
          hint: { key: 'medium:tagged', label: 'Tagged' },
        },
      ]

      expect(mediumHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for root path', () => {
      const value = 'https://medium.com/'

      expect(mediumHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a user feed with the feed segment last', () => {
      const value = 'https://medium.com/@alice.example/feed'
      const expected: DiscoverUriHint = { key: 'medium:posts', label: 'Posts' }

      expect(mediumHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed URL as itself', async () => {
      const value = 'http://www.medium.com/@alice/feed'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: { key: 'medium:posts', label: 'Posts' },
        },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [mediumHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
