import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { SoundcloudPage } from './soundcloud.js'
import { getSoundcloudPage, soundcloudHandler } from './soundcloud.js'

const userIdHtml = `
  <meta property="twitter:app:url:googleplay" content="soundcloud://users:24680">
  <meta property="al:ios:url" content="soundcloud://users:24680">
`
const playlistIdHtml = `
  <meta property="twitter:app:url:googleplay" content="soundcloud://playlists:12345">
  <meta property="al:ios:url" content="soundcloud://playlists:12345">
`

describe('getSoundcloudPage', () => {
  const value = 'https://soundcloud.com/alice'

  it('should return the user id the page carries', () => {
    const expected: SoundcloudPage = { kind: 'user', userId: '24680' }

    expect(getSoundcloudPage(value, userIdHtml)).toEqual(expected)
  })

  it('should return the playlist id a playlist page carries', () => {
    const value = 'https://soundcloud.com/alice/sets/example'
    const expected: SoundcloudPage = { kind: 'playlist', playlistId: '12345' }

    expect(getSoundcloudPage(value, playlistIdHtml)).toEqual(expected)
  })

  it('should return undefined without content', () => {
    expect(getSoundcloudPage(value, undefined)).toBeUndefined()
  })

  it('should return undefined when the content carries no user id', () => {
    const content = '<html><body>No user ID here</body></html>'

    expect(getSoundcloudPage(value, content)).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(getSoundcloudPage('https://example.com/alice', userIdHtml)).toBeUndefined()
  })
})

describe('soundcloudHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://soundcloud.com/alice'],
      [true, 'https://soundcloud.com/alice/'],
      [true, 'https://www.soundcloud.com/alice'],
      [true, 'https://m.soundcloud.com/alice'],
      [true, 'https://soundcloud.com/alice/tracks'],
      [true, 'https://soundcloud.com/alice/sets/summer'],
      [false, 'https://soundcloud.com'],
      [false, 'https://soundcloud.com/robots.txt'],
      [false, 'https://soundcloud.com/%40alice'],
      [false, 'https://example.com/alice'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(soundcloudHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return RSS feed when user ID found in content', () => {
      const value = 'https://soundcloud.com/alice'
      const expected = [
        {
          uri: 'https://feeds.soundcloud.com/users/soundcloud:users:24680/sounds.rss',
          hint: { key: 'soundcloud:tracks', label: 'Tracks' },
        },
      ]

      expect(soundcloudHandler.resolve(value, { content: userIdHtml })).toEqual(expected)
    })

    it('should return the playlist feed when the page carries a playlist id', () => {
      const value = 'https://soundcloud.com/alice/sets/example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://feeds.soundcloud.com/playlists/soundcloud:sets:12345/sounds.rss',
          hint: { key: 'soundcloud:playlist', label: 'Playlist' },
        },
      ]

      expect(soundcloudHandler.resolve(value, { content: playlistIdHtml })).toEqual(expected)
    })

    it('should return nothing when the page carries no user id', () => {
      const value = 'https://soundcloud.com/alice'
      const expected: Array<DiscoverUriEntry> = []

      expect(soundcloudHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the playlist hint for a playlist feed under soundcloud:playlists', () => {
      const value = 'https://feeds.soundcloud.com/playlists/soundcloud:playlists:12345/sounds.rss'
      const expected: DiscoverUriHint = { key: 'soundcloud:playlist', label: 'Playlist' }

      expect(soundcloudHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a playlist feed under soundcloud:playlists as itself', async () => {
      const value = 'https://feeds.soundcloud.com/playlists/soundcloud:playlists:12345/sounds.rss'
      const hint: DiscoverUriHint = { key: 'soundcloud:playlist', label: 'Playlist' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [soundcloudHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
