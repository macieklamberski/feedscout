import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { openeditionHandler } from './openedition.js'

describe('openeditionHandler', () => {
  describe('match', () => {
    it('should return true for a journal page', () => {
      expect(openeditionHandler.match('https://journals.openedition.org/example/1234', {})).toBe(
        true,
      )
    })

    it('should return false for the portal home', () => {
      expect(openeditionHandler.match('https://journals.openedition.org/', {})).toBe(false)
    })

    const values: Array<[boolean, string]> = [
      [true, 'https://journals.openedition.org/example'],
      [true, 'https://journals.openedition.org/example/?page=backend'],
      [true, 'https://journals.openedition.org/example-journal/'],
      [true, 'https://journals.openedition.org/1234/'],
      [false, 'https://journals.openedition.org/?page=backend&format=rssarticles'],
      [false, 'https://journals.openedition.org/feed.php'],
      [false, 'https://www.journals.openedition.org/example/'],
      [false, 'https://books.openedition.org/example/'],
      [false, 'https://example.com/example/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(openeditionHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return the documents, issues and reviews feeds for a journal', () => {
      const value = 'https://journals.openedition.org/example/1234'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://journals.openedition.org/example/backend?format=rssdocuments',
          hint: { key: 'openedition:documents', label: 'Documents' },
        },
        {
          uri: 'https://journals.openedition.org/example/backend?format=rssnumeros',
          hint: { key: 'openedition:issues', label: 'Issues' },
        },
        {
          uri: 'https://journals.openedition.org/example/backend?format=rssdocuments&type=review',
          hint: { key: 'openedition:reviews', label: 'Reviews' },
        },
      ]

      expect(openeditionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a journal as the page writes it', async () => {
      const value = 'https://journals.openedition.org/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'https://journals.openedition.org/c+plus/backend?format=rssdocuments',
        hint: { key: 'openedition:documents', label: 'Documents' },
      }
      const [documentsFeed] = await openeditionHandler.resolve(value, {})

      expect(documentsFeed).toEqual(expected)
    })

    it('should return https feeds for an http page', () => {
      const value = 'http://journals.openedition.org/example/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://journals.openedition.org/example/backend?format=rssdocuments',
          hint: { key: 'openedition:documents', label: 'Documents' },
        },
        {
          uri: 'https://journals.openedition.org/example/backend?format=rssnumeros',
          hint: { key: 'openedition:issues', label: 'Issues' },
        },
        {
          uri: 'https://journals.openedition.org/example/backend?format=rssdocuments&type=review',
          hint: { key: 'openedition:reviews', label: 'Reviews' },
        },
      ]

      expect(openeditionHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a URL outside OpenEdition Journals', () => {
      expect(openeditionHandler.resolve('https://example.com/example/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the documents hint for the documents feed at the journal home', () => {
      const value = 'https://journals.openedition.org/example/?page=backend&format=rssdocuments'
      const expected: DiscoverUriHint = { key: 'openedition:documents', label: 'Documents' }

      expect(openeditionHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return the documents feed at the journal home as itself', async () => {
      const value = 'https://journals.openedition.org/example/?page=backend&format=rssdocuments'
      const hint: DiscoverUriHint = { key: 'openedition:documents', label: 'Documents' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [openeditionHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
