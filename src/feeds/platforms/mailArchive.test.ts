import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { mailArchiveHandler } from './mailArchive.js'

describe('mailArchiveHandler', () => {
  describe('match', () => {
    it('should match a message page', () => {
      const value = 'https://www.mail-archive.com/gnupg-users@gnupg.org/msg43000.html'

      expect(mailArchiveHandler.match(value, {})).toBe(true)
    })

    it('should not match a site page', () => {
      expect(mailArchiveHandler.match('https://www.mail-archive.com/faq.html', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside The Mail Archive', () => {
      expect(mailArchiveHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should keep the plus of a list address as the page writes it', async () => {
      const value = 'https://www.mail-archive.com/c+plus@example.com/'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.mail-archive.com/c+plus@example.com/maillist.xml',
        hint: { key: 'mail-archive:list', label: 'Mailing list', format: 'rss' },
      }
      const [listFeed] = await mailArchiveHandler.resolve(value, {})

      expect(listFeed).toEqual(expected)
    })

    it('should return the list feed for a message page', () => {
      const value = 'https://www.mail-archive.com/gnupg-users@gnupg.org/msg43000.html'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.mail-archive.com/gnupg-users@gnupg.org/maillist.xml',
          hint: { key: 'mail-archive:list', label: 'Mailing list', format: 'rss' },
        },
        {
          uri: 'https://www.mail-archive.com/gnupg-users@gnupg.org/maillist.rdf',
          hint: { key: 'mail-archive:list', label: 'Mailing list', format: 'rdf' },
        },
      ]

      expect(mailArchiveHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the list hint for a list feed with a percent-encoded at sign', () => {
      const value = 'https://www.mail-archive.com/alice%40example.org/maillist.xml'
      const expected: DiscoverUriHint = {
        key: 'mail-archive:list',
        label: 'Mailing list',
        format: 'rss',
      }

      expect(mailArchiveHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an rdf list feed as itself', async () => {
      const value = 'https://mail-archive.com/alice@example.org/maillist.rdf'
      const options = {
        ...defaultPlatformOptions,
        handlers: [mailArchiveHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'mail-archive:list', label: 'Mailing list', format: 'rdf' } },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
