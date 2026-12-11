import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { bangumiHandler } from './bangumi.js'

describe('bangumiHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://bgm.tv/user/sai'],
      [true, 'https://bangumi.tv/user/animeing'],
      [true, 'https://bgm.tv/user/sai/timeline'],
      [true, 'https://bgm.tv/User/sai'],
      [true, 'https://bgm.tv/subject/253'],
      [true, 'https://bgm.tv/user/'],
      [false, 'https://example.com/user/sai'],
      [false, 'not a url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(bangumiHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Bangumi', () => {
      expect(bangumiHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the collections and timeline feeds for a user page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bgm.tv/feed/user/sai/interests',
          hint: { key: 'bangumi:collections', label: 'Collections' },
        },
        {
          uri: 'https://bgm.tv/feed/user/sai/timeline',
          hint: { key: 'bangumi:timeline', label: 'Timeline' },
        },
      ]

      expect(bangumiHandler.resolve('https://bgm.tv/user/sai', {})).toEqual(expected)
    })

    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://bgm.tv/user/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://bgm.tv/feed/user/c+plus/interests',
        hint: { key: 'bangumi:collections', label: 'Collections' },
      }
      const [collectionsFeed] = await bangumiHandler.resolve(value, {})

      expect(collectionsFeed).toEqual(expected)
    })

    it('should keep the case of a username', async () => {
      const value = 'https://bgm.tv/user/Sai'
      const expected: DiscoverUriEntry = {
        uri: 'https://bgm.tv/feed/user/Sai/interests',
        hint: { key: 'bangumi:collections', label: 'Collections' },
      }
      const [collectionsFeed] = await bangumiHandler.resolve(value, {})

      expect(collectionsFeed).toEqual(expected)
    })

    it('should return the bgm.tv feeds for a chii.in user page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bgm.tv/feed/user/sai/interests',
          hint: { key: 'bangumi:collections', label: 'Collections' },
        },
        {
          uri: 'https://bgm.tv/feed/user/sai/timeline',
          hint: { key: 'bangumi:timeline', label: 'Timeline' },
        },
      ]

      expect(bangumiHandler.resolve('https://chii.in/user/sai', {})).toEqual(expected)
    })

    it('should return the bgm.tv blog feed for any other page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://bgm.tv/feed/blog/all',
          hint: { key: 'bangumi:blog', label: 'Blog' },
        },
      ]

      expect(bangumiHandler.resolve('https://bangumi.tv/', {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the timeline hint for a timeline feed on bangumi.tv', () => {
      const value = 'https://bangumi.tv/feed/user/sai/timeline'
      const expected: DiscoverUriHint = { key: 'bangumi:timeline', label: 'Timeline' }

      expect(bangumiHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
