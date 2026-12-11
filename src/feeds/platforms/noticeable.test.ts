import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { isNoticeableHtml, noticeableHandler } from './noticeable.js'

const noticeableHtml = `
  <link
    rel="stylesheet"
    href="https://assets.noticeable.news/templates/noticeone/css/main.min.css"
  >
`

describe('isNoticeableHtml', () => {
  it('should return true for a Noticeable template stylesheet', () => {
    expect(isNoticeableHtml(noticeableHtml)).toBe(true)
  })

  it('should return false for another stylesheet', () => {
    const value = '<link rel="stylesheet" href="https://example.com/css/main.min.css">'

    expect(isNoticeableHtml(value)).toBe(false)
  })

  it('should return false for the widget loader', () => {
    const value = '<script src="https://sdk.noticeable.io/l.js" async></script>'

    expect(isNoticeableHtml(value)).toBe(false)
  })
})

describe('noticeableHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://example.noticeable.news/'],
      [true, 'https://example.noticeable.news/labels/bug-fix'],
      [false, 'https://noticeable.news/'],
      [false, 'https://www.noticeable.news/'],
      [false, 'https://example.com/labels/bug-fix'],
      [false, 'https://news.example.noticeable.news/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(noticeableHandler.match(url, {})).toBe(expected)
    })

    it('should match a custom domain with the Noticeable template', () => {
      const isMatch = noticeableHandler.match('https://changelog.example.com/', {
        content: noticeableHtml,
      })

      expect(isMatch).toBe(true)
    })
  })

  describe('resolve', () => {
    it('should return the label and newspage feeds for a label page', () => {
      const value = 'https://example.noticeable.news/labels/bug-fix'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.noticeable.news/bug-fix.rss',
          hint: { key: 'noticeable:label', label: 'Label', format: 'rss' },
        },
        {
          uri: 'https://example.noticeable.news/bug-fix.atom',
          hint: { key: 'noticeable:label', label: 'Label', format: 'atom' },
        },
        {
          uri: 'https://example.noticeable.news/bug-fix.json',
          hint: { key: 'noticeable:label', label: 'Label', format: 'json' },
        },
        {
          uri: 'https://example.noticeable.news/feed.rss',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.noticeable.news/feed.atom',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://example.noticeable.news/feed.json',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'json' },
        },
      ]

      expect(noticeableHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the label feed first for another spelling of a label page', async () => {
      const expected: DiscoverUriEntry = {
        uri: 'https://example.noticeable.news/bug-fix.rss',
        hint: { key: 'noticeable:label', label: 'Label', format: 'rss' },
      }

      for (const value of [
        'https://example.noticeable.news/labels/bug-fix/',
        'https://example.noticeable.news/Labels/bug-fix',
      ]) {
        const [labelFeed] = await noticeableHandler.resolve(value, {})

        expect(labelFeed).toEqual(expected)
      }
    })

    it('should return only the newspage feeds for a page outside a single label', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.noticeable.news/feed.rss',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.noticeable.news/feed.atom',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://example.noticeable.news/feed.json',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'json' },
        },
      ]

      for (const value of [
        'https://example.noticeable.news/publications/new-billing-api',
        'https://example.noticeable.news/labels/api,bug-fix',
        'https://example.noticeable.news/labels/',
      ]) {
        expect(noticeableHandler.resolve(value, {})).toEqual(expected)
      }
    })

    it('should keep the + of a label as the page writes it', async () => {
      const value = 'https://example.noticeable.news/labels/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.noticeable.news/c+plus.rss',
        hint: { key: 'noticeable:label', label: 'Label', format: 'rss' },
      }
      const [labelFeed] = await noticeableHandler.resolve(value, {})

      expect(labelFeed).toEqual(expected)
    })

    it('should return the newspage feeds for a custom domain', () => {
      const value = 'https://changelog.example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://changelog.example.com/feed.rss',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://changelog.example.com/feed.atom',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'atom' },
        },
        {
          uri: 'https://changelog.example.com/feed.json',
          hint: { key: 'noticeable:posts', label: 'Posts', format: 'json' },
        },
      ]

      expect(noticeableHandler.resolve(value, { content: noticeableHtml })).toEqual(expected)
    })

    it('should return empty array for an invalid URL', () => {
      expect(noticeableHandler.resolve('not-a-url', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the posts hint for a newspage RSS feed', () => {
      const value = 'https://example.noticeable.news/feed.rss'
      const expected: DiscoverUriHint = { key: 'noticeable:posts', label: 'Posts', format: 'rss' }

      expect(noticeableHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a newspage RSS feed as itself', async () => {
      const value = 'https://example.noticeable.news/feed.rss'
      const hint: DiscoverUriHint = { key: 'noticeable:posts', label: 'Posts', format: 'rss' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [noticeableHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
