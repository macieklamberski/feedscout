import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { type HubzillaUrl, hubzillaHandler, isHubzillaHtml, parseHubzillaUrl } from './hubzilla.js'

const hubzillaHtml = '<meta name="generator" content="hubzilla" />'
const otherHtml = '<meta name="generator" content="friendica 2026.05">'

describe('parseHubzillaUrl', () => {
  it('should return the channel for a channel page', () => {
    const expected: HubzillaUrl = { kind: 'channel', channel: 'alice' }

    expect(parseHubzillaUrl('https://example.org/channel/alice')).toEqual(expected)
  })

  it('should return the channel for an at-sign address', () => {
    const expected: HubzillaUrl = { kind: 'channel', channel: 'alice' }

    expect(parseHubzillaUrl('https://example.org/@alice')).toEqual(expected)
  })

  it('should return undefined for a page the parser does not name', () => {
    expect(parseHubzillaUrl('https://example.org/')).toBeUndefined()
  })
})

describe('isHubzillaHtml', () => {
  it('should return true for the hubzilla generator meta tag', () => {
    expect(isHubzillaHtml(hubzillaHtml)).toBe(true)
  })

  it('should return true for the zid script a custom theme keeps', () => {
    expect(isHubzillaHtml("<script>var zid = '';</script>")).toBe(true)
  })

  it('should return false for another platform', () => {
    expect(isHubzillaHtml(otherHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isHubzillaHtml('')).toBe(false)
  })
})

describe('hubzillaHandler', () => {
  describe('match', () => {
    it('should match a channel page', () => {
      expect(hubzillaHandler.match('https://example.org/channel/alice', hubzillaHtml)).toBe(true)
    })

    it('should match a channel page with a capitalized channel segment', () => {
      expect(hubzillaHandler.match('https://example.org/Channel/alice', hubzillaHtml)).toBe(true)
    })

    it('should match a profile page', () => {
      expect(hubzillaHandler.match('https://example.org/profile/alice', hubzillaHtml)).toBe(true)
    })

    it('should match a handle page', () => {
      expect(hubzillaHandler.match('https://example.org/@alice', hubzillaHtml)).toBe(true)
    })

    it('should not match a page outside a channel', () => {
      expect(hubzillaHandler.match('https://example.org/', hubzillaHtml)).toBe(false)
    })

    it('should not match without content', () => {
      expect(hubzillaHandler.match('https://example.org/channel/alice')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a channel as the page writes it', async () => {
      const value = 'https://example.org/channel/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.org/feed/c+plus',
        hint: { key: 'hubzilla:channel', label: 'Channel' },
      }
      const [channelFeed] = await hubzillaHandler.resolve(value)

      expect(channelFeed).toEqual(expected)
    })

    it('should return the channel feed', () => {
      const value = 'https://example.org/channel/alice'
      const expected = [
        {
          uri: 'https://example.org/feed/alice',
          hint: { key: 'hubzilla:channel', label: 'Channel' },
        },
      ]

      expect(hubzillaHandler.resolve(value)).toEqual(expected)
    })

    it('should return an empty array outside a channel', () => {
      expect(hubzillaHandler.resolve('https://example.org/')).toEqual([])
    })
  })
})
