import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { createReadLink } from '../../common/utils/links.js'
import { isPleromaHtml, type PleromaUrl, parsePleromaUrl, pleromaHandler } from './pleroma.js'

const pageUrl = 'https://example.com/'
const pleromaHtml =
  '<html><head><link rel="preload" href="/api/pleroma/frontend_configurations" as="fetch"></head></html>'
const otherHtml = '<html><head><meta name="generator" content="WordPress"></head></html>'

describe('parsePleromaUrl', () => {
  it('should return the profile for a user page', () => {
    const expected: PleromaUrl = { kind: 'profile', username: 'alice' }

    expect(parsePleromaUrl('https://pleroma.example/users/alice')).toEqual(expected)
  })

  it('should return undefined for a page outside a profile', () => {
    expect(parsePleromaUrl('https://pleroma.example/main/all')).toBeUndefined()
  })
})

describe('pleromaHandler', () => {
  describe('isPleromaHtml', () => {
    it('should return true for the preloaded frontend config', () => {
      expect(isPleromaHtml(pleromaHtml, createReadLink(pageUrl, undefined))).toBe(true)
    })

    it('should return true for the inlined frontend config', () => {
      const value =
        '<script id="initial-results" type="application/json">{"/api/pleroma/frontend_configurations":"e30="}</script>'

      expect(isPleromaHtml(value, createReadLink(pageUrl, undefined))).toBe(true)
    })

    it('should return false for the API path in prose', () => {
      const value = '<p>The admin endpoints sit under /api/pleroma/admin.</p>'

      expect(isPleromaHtml(value, createReadLink(pageUrl, undefined))).toBe(false)
    })

    it('should return false for non-Pleroma content', () => {
      expect(isPleromaHtml(otherHtml, createReadLink(pageUrl, undefined))).toBe(false)
    })
  })

  describe('match', () => {
    it('should return true for profile URL with Pleroma content', () => {
      expect(pleromaHandler.match('https://example.com/users/lain', { content: pleromaHtml })).toBe(
        true,
      )
    })

    it('should return false without content', () => {
      expect(pleromaHandler.match('https://example.com/users/lain')).toBe(false)
    })

    it('should return false for non-Pleroma content', () => {
      expect(pleromaHandler.match('https://example.com/users/lain', { content: otherHtml })).toBe(
        false,
      )
    })
  })

  describe('resolve', () => {
    it('should return empty array for a page outside a profile', () => {
      expect(pleromaHandler.resolve('https://pleroma.example/main/all')).toHaveLength(0)
    })

    it('should return atom feed for profile', () => {
      const value = 'https://example.com/users/lain'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/users/lain/feed.atom',
          hint: { key: 'pleroma:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://example.com/users/lain/feed.rss',
          hint: { key: 'pleroma:posts', label: 'Posts', format: 'rss' },
        },
      ]

      expect(pleromaHandler.resolve(value)).toEqual(expected)
    })
  })
})
