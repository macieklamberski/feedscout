import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { redcircleHandler } from './redcircle.js'

const showUuid = 'e8ab057c-683d-4375-a197-2dcc42d4f851'
const content = `<meta property="og:url" content="https://www.redcircle.com/shows/${showUuid}"/>`

describe('redcircleHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string, string | undefined]> = [
      [true, `https://redcircle.com/shows/${showUuid}`, undefined],
      [true, `https://www.redcircle.com/shows/${showUuid}/ep/0af0d3c2`, undefined],
      [true, 'https://redcircle.com/shows/japanese-with-alice', content],
      [false, 'https://redcircle.com/shows/japanese-with-alice', undefined],
      [false, 'https://redcircle.com/shows/japanese-with-alice', '<html></html>'],
      [
        false,
        'https://redcircle.com/shows/japanese-with-alice',
        '<meta property="og:url" content="/">',
      ],
      [false, 'https://redcircle.com/showsx/japanese-with-alice', content],
      [false, 'https://redcircle.com/', content],
      [false, `https://example.com/shows/${showUuid}`, undefined],
      [false, 'not-a-url', undefined],
    ]

    it.each(values)('should return %s for %s', (expected, url, value) => {
      expect(redcircleHandler.match(url, { content: value })).toBe(expected)
    })
  })

  describe('resolve', () => {
    const expected = [
      {
        uri: `https://feeds.redcircle.com/${showUuid}`,
        hint: { key: 'redcircle:show', label: 'Show' },
      },
    ]

    it('should return show feed from uuid in URL', () => {
      const value = `https://redcircle.com/shows/${showUuid}`

      expect(redcircleHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return show feed from og:url on slug episode page', () => {
      const value = 'https://redcircle.com/shows/japanese-with-alice/ep/0af0d3c2'
      const episodeContent = `<meta property="og:url" content="https://www.redcircle.com/shows/${showUuid}/ep/0af0d3c2"/>`

      expect(redcircleHandler.resolve(value, { content: episodeContent })).toEqual(expected)
    })

    it('should return empty array for slug page without content', () => {
      const value = 'https://redcircle.com/shows/japanese-with-alice'

      expect(redcircleHandler.resolve(value, {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the show key for a show feed', () => {
      const value = `https://feeds.redcircle.com/${showUuid}`
      const expected: DiscoverUriHint = { key: 'redcircle:show', label: 'Show' }

      expect(redcircleHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a show feed as itself', async () => {
      const value = `https://feeds.redcircle.com/${showUuid}`
      const options = {
        ...defaultPlatformOptions,
        handlers: [redcircleHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'redcircle:show', label: 'Show' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
