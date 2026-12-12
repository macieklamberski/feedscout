import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { dasaugeHandler } from './dasauge.js'

const jobsHint: DiscoverUriHint = { key: 'dasauge:jobs', label: 'Jobs', format: 'atom' }
const workspacesHint: DiscoverUriHint = {
  key: 'dasauge:workspaces',
  label: 'Workspaces',
  format: 'atom',
}

describe('dasaugeHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://dasauge.de/-alice/'],
      [false, 'https://shop.dasauge.de/-alice/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(dasaugeHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside dasauge', () => {
      expect(dasaugeHandler.resolve('https://example.com/-alice/', {})).toHaveLength(0)
    })

    it('should return the site-wide feeds on the page host', () => {
      const value = 'https://dasauge.at/-carol-jones'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://dasauge.at/jobs/feed', hint: jobsHint },
        { uri: 'https://dasauge.at/workspaces/feed', hint: workspacesHint },
      ]

      expect(dasaugeHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the profile hint for a profile feed on another dasauge host', () => {
      const value = 'https://dasauge.co.uk/-alice/?rss='
      const expected: DiscoverUriHint = { key: 'dasauge:profile', label: 'Profile' }

      expect(dasaugeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('discoverUrisFromPlatform', () => {
    it('should return a jobs feed as itself', async () => {
      const value = 'http://dasauge.ch/jobs/feed'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'http://dasauge.ch/jobs/feed', hint: jobsHint },
      ]
      const uris = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [dasaugeHandler],
        baseUrl: value,
      })

      expect(uris).toEqual(expected)
    })
  })
})
