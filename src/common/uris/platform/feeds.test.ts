import { describe, expect, it } from 'bun:test'
import { atwiki, plurk, typecho } from 'urlatlas'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../types.js'
import { hintKeys, withHintLabel, withHintLabels } from './feeds.js'

describe('withHintLabel', () => {
  it('should add the label to a hint', () => {
    const value = { key: 'plurk:plurks' }
    const expected: DiscoverUriHint = {
      key: 'plurk:plurks',
      label: 'Plurks',
    }

    expect(withHintLabel(value)).toEqual(expected)
  })

  it('should return undefined for undefined', () => {
    const value = undefined

    expect(withHintLabel(value)).toBeUndefined()
  })
})

describe('hintKeys', () => {
  it('should hold the hint key of every feed of a defined table', () => {
    const expected = ['plurk:plurks', 'plurk:responses']

    withHintLabels(plurk.feeds)

    expect([...hintKeys]).toEqual(expect.arrayContaining(expected))
  })
})

describe('withHintLabels', () => {
  describe('getFeedHint', () => {
    const atwikiFeeds = withHintLabels(atwiki.feeds)
    const plurkFeeds = withHintLabels(plurk.feeds)

    it('should return the labelled hint of a feed whose row names a format', () => {
      const value = 'https://w.atwiki.jp/alice/feed.atom'
      const expected: DiscoverUriHint = {
        key: 'atwiki:updated-pages',
        label: 'Updated pages',
        format: 'atom',
      }

      expect(atwikiFeeds.getFeedHint(value)).toEqual(expected)
    })

    it('should return the labelled hint of a feed whose row names no format', () => {
      const value = 'https://www.plurk.com/alice.xml'
      const expected: DiscoverUriHint = {
        key: 'plurk:plurks',
        label: 'Plurks',
      }

      expect(plurkFeeds.getFeedHint(value)).toEqual(expected)
    })

    it('should return undefined for a URL no row reads', () => {
      const value = 'https://www.plurk.com/alice'

      expect(plurkFeeds.getFeedHint(value)).toBeUndefined()
    })
  })

  describe('getFeedEntry', () => {
    const plurkFeeds = withHintLabels(plurk.feeds)
    const typechoFeeds = withHintLabels(typecho.feeds)

    it('should return the feed with its labelled hint', () => {
      const value = { username: 'alice' }
      const expected: DiscoverUriEntry = {
        uri: 'https://www.plurk.com/alice.xml',
        hint: {
          key: 'plurk:plurks',
          label: 'Plurks',
        },
      }

      expect(plurkFeeds.getFeedEntry('plurks', { values: value })).toEqual(expected)
    })

    it('should return the feed of the format with the format in its labelled hint', () => {
      const value = { root: 'https://example.com' }
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/feed/atom/',
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
          format: 'atom',
        },
      }
      const entry = typechoFeeds.getFeedEntry('posts', { values: value, format: 'atom' })

      expect(entry).toEqual(expected)
    })

    it('should return undefined for a placeholder with no value', () => {
      const value = {}

      expect(plurkFeeds.getFeedEntry('plurks', { values: value })).toBeUndefined()
    })
  })

  describe('getFeedSpellings', () => {
    const spellingFeeds = withHintLabels(typecho.feeds)

    it('should return every spelling of the feed with its labelled hint', () => {
      const value = { root: 'https://example.com' }
      const expected: DiscoverUriEntry = {
        uri: ['https://example.com/feed/', 'https://example.com/index.php/feed/'],
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
        },
      }

      expect(spellingFeeds.getFeedSpellings('posts', { values: value })).toEqual(expected)
    })

    it('should return the spellings of the format with the format in its labelled hint', () => {
      const value = { root: 'https://example.com' }
      const expected: DiscoverUriEntry = {
        uri: ['https://example.com/feed/atom/', 'https://example.com/index.php/feed/atom/'],
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
          format: 'atom',
        },
      }

      const spellings = spellingFeeds.getFeedSpellings('posts', { values: value, format: 'atom' })

      expect(spellings).toEqual(expected)
    })

    it('should split a root with a path into the scheme, host and base', () => {
      const value = { root: 'https://example.com/my%20blog/' }
      const expected: DiscoverUriEntry = {
        uri: [
          'https://example.com/my%20blog/feed/',
          'https://example.com/my%20blog/index.php/feed/',
        ],
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
        },
      }

      expect(spellingFeeds.getFeedSpellings('posts', { values: value })).toEqual(expected)
    })

    it('should keep the plus of a root path as the root writes it', () => {
      const value = { root: 'https://example.com/r+d/' }
      const expected: DiscoverUriEntry = {
        uri: ['https://example.com/r+d/feed/', 'https://example.com/r+d/index.php/feed/'],
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
        },
      }

      expect(spellingFeeds.getFeedSpellings('posts', { values: value })).toEqual(expected)
    })

    it('should return undefined when the values fill no row of the key', () => {
      const value = {}

      expect(spellingFeeds.getFeedSpellings('posts', { values: value })).toBeUndefined()
    })
  })

  describe('forSite', () => {
    const pageFeeds = withHintLabels(typecho.feeds)

    it('should return the feed of a page with its labelled hint', () => {
      const value = 'https://example.com/archives/13/'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/feed/atom/',
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
          format: 'atom',
        },
      }
      const page = pageFeeds.forSite(value)

      expect(page?.getFeedEntry('posts', { format: 'atom' })).toEqual(expected)
    })

    it('should return every spelling of the feed of a page with its labelled hint', () => {
      const value = 'https://example.com/archives/13/'
      const expected: DiscoverUriEntry = {
        uri: ['https://example.com/feed/', 'https://example.com/index.php/feed/'],
        hint: {
          key: 'typecho:posts',
          label: 'Posts',
        },
      }
      const page = pageFeeds.forSite(value)

      expect(page?.getFeedSpellings('posts')).toEqual(expected)
    })

    it('should return undefined for an unparsable URL', () => {
      const value = 'not a url'

      expect(pageFeeds.forSite(value)).toBeUndefined()
    })
  })
})
