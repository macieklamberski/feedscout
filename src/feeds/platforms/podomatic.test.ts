import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { type PodomaticUrl, parsePodomaticUrl, podomaticHandler } from './podomatic.js'

describe('parsePodomaticUrl', () => {
  it('should return the podcast for a show subdomain', () => {
    const expected: PodomaticUrl = { kind: 'podcast', show: 'example-show' }

    expect(parsePodomaticUrl('https://example-show.podomatic.com/')).toEqual(expected)
  })
})

describe('podomaticHandler', () => {
  describe('match', () => {
    it('should match a show subdomain', () => {
      expect(podomaticHandler.match('https://example-show.podomatic.com/')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(podomaticHandler.match('https://example.com/podcasts/example-show')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the show feed from a subdomain', () => {
      const value = 'https://example-show.podomatic.com/'
      const expected = [
        {
          uri: 'https://example-show.podomatic.com/rss2.xml',
          hint: { key: 'podomatic:show', label: 'Show' },
        },
      ]

      expect(podomaticHandler.resolve(value)).toEqual(expected)
    })

    it('should return an empty array for the directory index', () => {
      expect(podomaticHandler.resolve('https://www.podomatic.com/podcasts')).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the show hint for an archive feed', () => {
      const value = 'https://example-show.podomatic.com/archive/rss2.xml'
      const expected: DiscoverUriHint = { key: 'podomatic:show', label: 'Show' }

      expect(podomaticHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
