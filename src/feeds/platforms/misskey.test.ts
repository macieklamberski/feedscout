import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { isMisskeyHtml, type MisskeyUrl, misskeyHandler, parseMisskeyUrl } from './misskey.js'

const misskeyHtml = '<html><head><meta name="application-name" content="Misskey"></head></html>'
const otherHtml = '<html><head><meta name="application-name" content="Mastodon"></head></html>'

describe('parseMisskeyUrl', () => {
  it('should return the profile for a user page', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'alice' }

    expect(parseMisskeyUrl('https://misskey.io/@alice')).toEqual(expected)
  })

  it('should return the profile for a user subpage', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'alice' }

    expect(parseMisskeyUrl('https://misskey.io/@alice/notes')).toEqual(expected)
  })

  it('should return the profile of a remote account with its host', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'alice@mastodon.social' }

    expect(parseMisskeyUrl('https://misskey.io/@alice@mastodon.social')).toEqual(expected)
  })

  it('should return the whole remote account for a local part with a dot', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'first.last@mastodon.social' }

    expect(parseMisskeyUrl('https://misskey.io/@first.last@mastodon.social')).toEqual(expected)
  })

  it('should return the profile without its rss or json feed suffix', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'alice' }

    expect(parseMisskeyUrl('https://misskey.io/@alice.rss')).toEqual(expected)
    expect(parseMisskeyUrl('https://misskey.io/@alice.json')).toEqual(expected)
  })

  it('should keep a suffix that is not a feed format', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'alice.html' }

    expect(parseMisskeyUrl('https://misskey.io/@alice.html')).toEqual(expected)
  })

  it('should return undefined for a page outside a profile', () => {
    expect(parseMisskeyUrl('https://misskey.io/explore')).toBeUndefined()
  })

  it('should return the profile without its feed suffix', () => {
    const expected: MisskeyUrl = { kind: 'profile', username: 'alice' }

    expect(parseMisskeyUrl('https://misskey.io/@alice.atom')).toEqual(expected)
  })
})

describe('misskeyHandler', () => {
  describe('isMisskeyHtml', () => {
    it('should return true for Misskey application-name meta tag', () => {
      expect(isMisskeyHtml(misskeyHtml)).toBe(true)
    })

    it('should be case-insensitive', () => {
      expect(isMisskeyHtml('<meta name="application-name" content="misskey">')).toBe(true)
      expect(isMisskeyHtml('<meta name="application-name" content="MISSKEY">')).toBe(true)
    })

    it('should return true for Sharkey application-name meta tag', () => {
      expect(isMisskeyHtml('<meta name="application-name" content="Sharkey">')).toBe(true)
    })

    it('should return true for the misskey_meta script without application-name', () => {
      expect(isMisskeyHtml('<script type="application/json" id="misskey_meta">{}</script>')).toBe(
        true,
      )
    })

    it('should return true for a single-quoted misskey_meta id', () => {
      expect(isMisskeyHtml("<script id='misskey_meta'>{}</script>")).toBe(true)
    })

    it('should return false for non-Misskey application-name', () => {
      expect(isMisskeyHtml(otherHtml)).toBe(false)
    })

    it('should return false for empty content', () => {
      expect(isMisskeyHtml('')).toBe(false)
    })
  })

  describe('match', () => {
    it('should return true for profile URL with Misskey content', () => {
      expect(misskeyHandler.match('https://example.com/@ai', misskeyHtml)).toBe(true)
    })

    it('should return false without content', () => {
      expect(misskeyHandler.match('https://example.com/@ai')).toBe(false)
    })

    it('should return false for non-Misskey content', () => {
      expect(misskeyHandler.match('https://example.com/@ai', otherHtml)).toBe(false)
    })

    it('should return false for non-profile paths', () => {
      expect(misskeyHandler.match('https://example.com/explore', misskeyHtml)).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a page outside a profile', () => {
      expect(misskeyHandler.resolve('https://misskey.io/explore')).toEqual([])
    })

    it('should return atom, rss, and json feeds for profile', () => {
      const value = 'https://example.com/@ai'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/@ai.atom',
          hint: { key: 'misskey:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://example.com/@ai.rss',
          hint: { key: 'misskey:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/@ai.json',
          hint: { key: 'misskey:posts', label: 'Posts', format: 'json' },
        },
      ]

      expect(misskeyHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a username as the page writes it', async () => {
      const value = 'https://misskey.io/@alice+bob'
      const expected: DiscoverUriEntry = {
        uri: 'https://misskey.io/@alice+bob.atom',
        hint: { key: 'misskey:posts', label: 'Posts', format: 'atom' },
      }
      const [postsFeed] = await misskeyHandler.resolve(value)

      expect(postsFeed).toEqual(expected)
    })

    it('should return all three formats regardless of subpath', () => {
      const value = 'https://example.com/@ai/notes'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/@ai.atom',
          hint: { key: 'misskey:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://example.com/@ai.rss',
          hint: { key: 'misskey:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/@ai.json',
          hint: { key: 'misskey:posts', label: 'Posts', format: 'json' },
        },
      ]

      expect(misskeyHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for non-profile paths', () => {
      expect(misskeyHandler.resolve('https://example.com/explore')).toEqual([])
    })
  })
})
