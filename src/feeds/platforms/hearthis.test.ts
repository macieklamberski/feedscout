import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { hearthisHandler } from './hearthis.js'

describe('hearthisHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://hearthis.at/alice-smith'],
      [false, 'https://example.com/alice-smith'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(hearthisHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a username as the page writes it', async () => {
      const value = 'https://hearthis.at/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://hearthis.at/c+plus/podcast/',
        hint: { key: 'hearthis:tracks', label: 'Tracks' },
      }
      const [usernameFeed] = await hearthisHandler.resolve(value)

      expect(usernameFeed).toEqual(expected)
    })

    it('should return empty array for a URL outside hearthis.at', () => {
      expect(hearthisHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for user', () => {
      const value = 'https://hearthis.at/alice-smith'
      const expected = [
        {
          uri: 'https://hearthis.at/alice-smith/podcast/',
          hint: { key: 'hearthis:tracks', label: 'Tracks' },
        },
        {
          uri: 'https://hearthis.at/alice-smith/rss/',
          hint: { key: 'hearthis:track-list', label: 'Track list' },
        },
        {
          uri: 'https://hearthis.at/new_tracks.rss',
          hint: { key: 'hearthis:new-tracks', label: 'New tracks' },
        },
      ]

      expect(hearthisHandler.resolve(value)).toEqual(expected)
    })

    it('should return the feed of new tracks for the front page', () => {
      const value = 'https://hearthis.at'
      const expected: DiscoverUriEntry = {
        uri: 'https://hearthis.at/new_tracks.rss',
        hint: { key: 'hearthis:new-tracks', label: 'New tracks' },
      }

      expect(hearthisHandler.resolve(value)).toContainEqual(expected)
    })

    it('should return the feed of new tracks for a set', () => {
      const value = 'https://hearthis.at/set/12345-67890/'
      const expected: DiscoverUriEntry = {
        uri: 'https://hearthis.at/new_tracks.rss',
        hint: { key: 'hearthis:new-tracks', label: 'New tracks' },
      }

      expect(hearthisHandler.resolve(value)).toContainEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the tracks key for a user feed spelled podcast.xml', () => {
      const value = 'https://hearthis.at/alice/podcast.xml'
      const expected: DiscoverUriHint = { key: 'hearthis:tracks', label: 'Tracks' }

      expect(hearthisHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
