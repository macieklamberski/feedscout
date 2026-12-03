import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { type FluxbbUrl, fluxbbHandler, isFluxbbHtml, parseFluxbbUrl } from './fluxbb.js'

const fluxbbHtml = '<div id="brdheader"></div><div id="brdmain"></div>'
const partialHtml = '<div id="brdmain"></div>'

describe('parseFluxbbUrl', () => {
  it('should return the forum with its board path', () => {
    const expected: FluxbbUrl = { kind: 'forum', boardPath: '/forums', forumId: '3' }

    expect(parseFluxbbUrl('https://example.com/forums/viewforum.php?id=3')).toEqual(expected)
  })

  it('should return the topic with its board path', () => {
    const expected: FluxbbUrl = { kind: 'topic', boardPath: '', topicId: '42' }

    expect(parseFluxbbUrl('https://example.com/viewtopic.php?id=42')).toEqual(expected)
  })

  it('should return the board for a forum page without an id', () => {
    const expected: FluxbbUrl = { kind: 'board', boardPath: '/forums' }

    expect(parseFluxbbUrl('https://example.com/forums/viewforum.php')).toEqual(expected)
  })

  it('should return the board for the index', () => {
    const expected: FluxbbUrl = { kind: 'board', boardPath: '/forums' }

    expect(parseFluxbbUrl('https://example.com/forums/index.php')).toEqual(expected)
  })
})

describe('isFluxbbHtml', () => {
  it('should return true when both board wrappers are present', () => {
    expect(isFluxbbHtml(fluxbbHtml)).toBe(true)
  })

  it('should return true for the menu and footer a custom template keeps', () => {
    expect(isFluxbbHtml('<div id="brdmenu"></div><div id="brdfooter"></div>')).toBe(true)
  })

  it('should return true for single-quoted board wrapper ids', () => {
    expect(isFluxbbHtml("<div id='brdheader'></div><div id='brdmain'></div>")).toBe(true)
  })

  it('should return false when only one wrapper is present', () => {
    expect(isFluxbbHtml(partialHtml)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isFluxbbHtml('')).toBe(false)
  })
})

describe('fluxbbHandler', () => {
  describe('match', () => {
    it('should match a FluxBB board', () => {
      expect(fluxbbHandler.match('https://example.org/', fluxbbHtml)).toBe(true)
    })

    it('should not match without content', () => {
      expect(fluxbbHandler.match('https://example.org/')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should keep a forum id with & inside the fid query value', () => {
      const value = 'https://example.com/viewforum.php?id=1%26type%3DRSS'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/extern.php?action=feed&fid=1%26type=RSS&type=atom',
          hint: { key: 'fluxbb:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.com/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.com/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for a URL that does not parse', () => {
      expect(fluxbbHandler.resolve('not-a-url')).toEqual([])
    })

    it('should return empty array for a URL without an origin', () => {
      const value = 'example://example.org/viewforum.php?id=3'

      expect(fluxbbHandler.resolve(value)).toEqual([])
    })

    it('should return the forum feed for a capitalized viewforum.php segment', () => {
      const value = 'https://example.org/Viewforum.php?id=3'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/extern.php?action=feed&fid=3&type=atom',
          hint: { key: 'fluxbb:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should return both feed formats', () => {
      const value = 'https://example.org/index.php'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should add the forum feed for a forum page', () => {
      const value = 'https://example.org/viewforum.php?id=3'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/extern.php?action=feed&fid=3&type=atom',
          hint: { key: 'fluxbb:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should add the topic feed for a topic page', () => {
      const value = 'https://example.org/viewtopic.php?id=7520'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/extern.php?action=feed&tid=7520&type=atom',
          hint: { key: 'fluxbb:topic', label: 'Topic' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should add the topic feed for a topic page with a capitalized viewtopic.php segment', () => {
      const value = 'https://example.org/Viewtopic.php?id=7520'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/extern.php?action=feed&tid=7520&type=atom',
          hint: { key: 'fluxbb:topic', label: 'Topic' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should build the feeds from a board under a sub-path', () => {
      const value = 'https://example.org/forums/index.php'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/forums/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/forums/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should build the feeds from a board under a sub-path with a capitalized php extension', () => {
      const value = 'https://example.org/forums/index.PHP'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/forums/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/forums/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })

    it('should build the feeds from a sub-path without a trailing slash', () => {
      const value = 'https://example.org/forums'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/forums/extern.php?action=feed&type=rss',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'rss' },
        },
        {
          uri: 'https://example.org/forums/extern.php?action=feed&type=atom',
          hint: { key: 'fluxbb:posts', label: 'Posts', format: 'atom' },
        },
      ]

      expect(fluxbbHandler.resolve(value)).toEqual(expected)
    })
  })
})
