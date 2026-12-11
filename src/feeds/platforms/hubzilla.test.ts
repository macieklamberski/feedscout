import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { hubzillaHandler, isHubzillaHtml } from './hubzilla.js'

const hubzillaHtml = '<meta name="generator" content="hubzilla" />'
const otherHtml = '<meta name="generator" content="friendica 2026.05">'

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
      const isMatch = hubzillaHandler.match('https://example.org/channel/alice', {
        content: hubzillaHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should match a channel page with a capitalized channel segment', () => {
      const isMatch = hubzillaHandler.match('https://example.org/Channel/alice', {
        content: hubzillaHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should match a profile page', () => {
      const isMatch = hubzillaHandler.match('https://example.org/profile/alice', {
        content: hubzillaHtml,
      })

      expect(isMatch).toBe(true)
    })

    it('should match a handle page', () => {
      expect(hubzillaHandler.match('https://example.org/@alice', { content: hubzillaHtml })).toBe(
        true,
      )
    })

    it('should not match a page outside a channel', () => {
      expect(hubzillaHandler.match('https://example.org/', { content: hubzillaHtml })).toBe(false)
    })

    it('should not match without content', () => {
      expect(hubzillaHandler.match('https://example.org/channel/alice', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a channel as the page writes it', async () => {
      const value = 'https://example.org/channel/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.org/feed/c+plus',
        hint: { key: 'hubzilla:channel', label: 'Channel' },
      }
      const [channelFeed] = await hubzillaHandler.resolve(value, {})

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

      expect(hubzillaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return an empty array outside a channel', () => {
      expect(hubzillaHandler.resolve('https://example.org/', {})).toHaveLength(0)
    })
  })
})
