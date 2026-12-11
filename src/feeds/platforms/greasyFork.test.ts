import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import type { GreasyForkPage, GreasyForkUrl } from './greasyFork.js'
import { getGreasyForkPage, greasyForkHandler, parseGreasyForkUrl } from './greasyFork.js'

const scriptPage = `
  <dl>
    <dt class="script-show-author"><span>Author</span></dt>
    <dd class="script-show-author"><span><a href="/en/users/6117-junkblocker">junkblocker</a></span></dd>
  </dl>
`

describe('parseGreasyForkUrl', () => {
  it('should return the user for a user page', () => {
    const expected: GreasyForkUrl = { kind: 'user', locale: 'en', userId: '1' }

    expect(parseGreasyForkUrl('https://greasyfork.org/en/users/1-jasonbarnabe')).toEqual(expected)
  })

  it('should keep a locale with a numeric region', () => {
    const expected: GreasyForkUrl = { kind: 'user', locale: 'es-419', userId: '1' }

    expect(parseGreasyForkUrl('https://greasyfork.org/es-419/users/1-jasonbarnabe')).toEqual(
      expected,
    )
  })

  it('should return the script for a script page', () => {
    const value = 'https://greasyfork.org/en/scripts/6261-rss-atom-feed-subscribe-button-generator'
    const expected: GreasyForkUrl = { kind: 'script', locale: 'en' }

    expect(parseGreasyForkUrl(value)).toEqual(expected)
  })

  it('should return the home page for a script listing', () => {
    const expected: GreasyForkUrl = { kind: 'home', locale: 'en' }

    expect(parseGreasyForkUrl('https://greasyfork.org/en/scripts?sort=updated')).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parseGreasyForkUrl('https://example.com/en/users/1-jasonbarnabe')).toBeUndefined()
  })
})

describe('getGreasyForkPage', () => {
  it('should return the author of a script page', () => {
    const value = 'https://greasyfork.org/en/scripts/6261-rss-atom-feed-subscribe-button-generator'
    const expected: GreasyForkPage = { kind: 'user', locale: 'en', userId: '6117' }

    expect(getGreasyForkPage(value, scriptPage)).toEqual(expected)
  })

  it('should return undefined for a script page without an author', () => {
    const value =
      'https://greasyfork.org/en/scripts/6261-rss-atom-feed-subscribe-button-generator/feedback'

    expect(getGreasyForkPage(value, '<div class="script-discussion-list"></div>')).toBeUndefined()
  })

  it('should return undefined for a script page without content', () => {
    const value = 'https://greasyfork.org/en/scripts/6261-rss-atom-feed-subscribe-button-generator'

    expect(getGreasyForkPage(value, undefined)).toBeUndefined()
  })
})

describe('greasyForkHandler', () => {
  describe('match', () => {
    it('should match a Greasy Fork page', () => {
      expect(greasyForkHandler.match('https://greasyfork.org/en/users/1-jasonbarnabe')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(greasyForkHandler.match('https://example.com/en/users/1-jasonbarnabe')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Greasy Fork', () => {
      expect(greasyForkHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return the user scripts feed for a user page', () => {
      const value = 'https://greasyfork.org/zh-CN/users/1076667-schimon'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.greasyfork.org/zh-CN/scripts.atom?by=1076667&filter_locale=0',
          hint: { key: 'greasy-fork:user', label: 'User scripts' },
        },
      ]

      expect(greasyForkHandler.resolve(value)).toEqual(expected)
    })

    it('should return the author scripts feed for a script page', () => {
      const value =
        'https://greasyfork.org/en/scripts/6261-rss-atom-feed-subscribe-button-generator'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.greasyfork.org/en/scripts.atom?by=6117&filter_locale=0',
          hint: { key: 'greasy-fork:user', label: 'User scripts' },
        },
      ]

      expect(greasyForkHandler.resolve(value, scriptPage)).toEqual(expected)
    })

    it('should return the site feeds for any other page', () => {
      const value = 'https://greasyfork.org/de/scripts'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.greasyfork.org/de/scripts.atom?sort=created',
          hint: { key: 'greasy-fork:new', label: 'New scripts' },
        },
        {
          uri: 'https://api.greasyfork.org/de/scripts.atom?sort=updated',
          hint: { key: 'greasy-fork:updated', label: 'Updated scripts' },
        },
      ]

      expect(greasyForkHandler.resolve(value)).toEqual(expected)
    })

    it('should return the English feeds of a user page without a locale', () => {
      const value = 'http://greasyfork.org/users/1-jasonbarnabe'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.greasyfork.org/en/scripts.atom?by=1&filter_locale=0',
          hint: { key: 'greasy-fork:user', label: 'User scripts' },
        },
      ]

      expect(greasyForkHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the updated hint for the updated scripts feed on Sleazy Fork', () => {
      const value = 'https://api.sleazyfork.org/zh-CN/scripts.atom?sort=updated'
      const expected: DiscoverUriHint = {
        key: 'greasy-fork:updated',
        label: 'Updated scripts',
      }

      expect(greasyForkHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
