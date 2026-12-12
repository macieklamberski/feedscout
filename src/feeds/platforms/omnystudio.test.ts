import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { omnystudioHandler } from './omnystudio.js'

describe('omnystudioHandler', () => {
  describe('match', () => {
    it('should match a show page', () => {
      expect(omnystudioHandler.match('https://omny.fm/shows/example-show', {})).toBe(true)
    })

    it('should not match the site root', () => {
      expect(omnystudioHandler.match('https://omny.fm/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the show feed', () => {
      const value = 'https://omny.fm/shows/example-show'
      const expected = [
        {
          uri: 'https://omny.fm/shows/example-show/playlists/podcast.rss',
          hint: { key: 'omnystudio:show', label: 'Show' },
        },
      ]

      expect(omnystudioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the playlist and show feeds for a playlist page', () => {
      const value = 'https://omny.fm/shows/example-show/playlists/example-playlist'
      const expected = [
        {
          uri: 'https://omny.fm/shows/example-show/playlists/example-playlist.rss',
          hint: { key: 'omnystudio:playlist', label: 'Playlist' },
        },
        {
          uri: 'https://omny.fm/shows/example-show/playlists/podcast.rss',
          hint: { key: 'omnystudio:show', label: 'Show' },
        },
      ]

      expect(omnystudioHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a playlist as the page writes it', async () => {
      const value = 'https://omny.fm/shows/example-show/playlists/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://omny.fm/shows/example-show/playlists/c+plus.rss',
        hint: { key: 'omnystudio:playlist', label: 'Playlist' },
      }
      const [playlistFeed] = await omnystudioHandler.resolve(value, {})

      expect(playlistFeed).toEqual(expected)
    })

    it('should return an empty array for the site root', () => {
      expect(omnystudioHandler.resolve('https://omny.fm/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the show hint for a feed on the content host', () => {
      const value =
        'https://www.omnycontent.com/d/playlist/11111111-aaaa-4bbb-8ccc-111111111111/22222222-aaaa-4bbb-8ccc-222222222222/33333333-aaaa-4bbb-8ccc-333333333333/podcast.rss'
      const expected: DiscoverUriHint = { key: 'omnystudio:show', label: 'Show' }

      expect(omnystudioHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a playlist feed as itself', async () => {
      const value = 'https://omny.fm/shows/example-show/playlists/example-playlist.rss'
      const options = {
        ...defaultPlatformOptions,
        handlers: [omnystudioHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://omny.fm/shows/example-show/playlists/example-playlist.rss',
          hint: { key: 'omnystudio:playlist', label: 'Playlist' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
