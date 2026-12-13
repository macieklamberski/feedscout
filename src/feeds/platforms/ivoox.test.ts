import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { ivooxHandler } from './ivoox.js'

describe('ivooxHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.ivoox.com/podcast-example-show_sq_f1234_1.html'],
      [false, 'https://example.com/podcast-example-show_sq_f1234_1.html'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(ivooxHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside iVoox', () => {
      expect(ivooxHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return feed URL for podcast page', () => {
      const value = 'https://www.ivoox.com/podcast-example-show_sq_f1234_1.html'
      const expected = [
        {
          uri: 'https://feeds.ivoox.com/feed_fg_f1234_filtro_1.xml',
          hint: { key: 'ivoox:podcast', label: 'Podcast' },
        },
      ]

      expect(ivooxHandler.resolve(value)).toEqual(expected)
    })

    it('should return feed URL of the series an episode page names', () => {
      const value = 'https://www.ivoox.com/example-episode-audios-mp3_rf_5678_1.html'
      const content = `
        <a href="/podcast-other-show_sq_f9999_1.html">Other show</a>
        <script type="application/ld+json">
          {"partOfSeries":{"@type":"PodcastSeries","@id":"https://www.ivoox.com/podcast-example-show_sq_f1234_1.html#podcast"}}
        </script>
      `
      const expected = [
        {
          uri: 'https://feeds.ivoox.com/feed_fg_f1234_filtro_1.xml',
          hint: { key: 'ivoox:podcast', label: 'Podcast' },
        },
      ]

      expect(ivooxHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return feed URL of the series an episode page names by a relative url', () => {
      const value = 'https://www.ivoox.com/example-episode-audios-mp3_rf_5678_1.html'
      const content = `
        <script type="application/ld+json">
          {"partOfSeries":{"@type":"PodcastSeries","@id":"/podcast-example-show_sq_f1234_1.html#podcast"}}
        </script>
      `
      const expected = [
        {
          uri: 'https://feeds.ivoox.com/feed_fg_f1234_filtro_1.xml',
          hint: { key: 'ivoox:podcast', label: 'Podcast' },
        },
      ]

      expect(ivooxHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return empty array for episode page without content', () => {
      const value = 'https://www.ivoox.com/example-episode-audios-mp3_rf_5678_1.html'

      expect(ivooxHandler.resolve(value)).toHaveLength(0)
    })

    it('should read an episode page with a long run of partOfSeries in linear time', () => {
      const value = 'https://www.ivoox.com/example-episode-audios-mp3_rf_5678_1.html'
      const content = '"partOfSeries":{'.repeat(25_000)

      const result = ivooxHandler.resolve(value, { content })

      expect(result).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the podcast hint for a podcast feed on the site host', () => {
      const value = 'https://www.ivoox.com/example_fg_f12345_filtro_1.xml'
      const expected: DiscoverUriHint = { key: 'ivoox:podcast', label: 'Podcast' }

      expect(ivooxHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a podcast feed on the site host as itself', async () => {
      const value = 'https://www.ivoox.com/example_fg_f12345_filtro_1.xml'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'ivoox:podcast', label: 'Podcast' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [ivooxHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
