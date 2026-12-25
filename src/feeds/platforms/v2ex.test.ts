import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { parseV2exUrl, type V2exUrl, v2exHandler } from './v2ex.js'

describe('parseV2exUrl', () => {
  it('should return the node for a node page', () => {
    const expected: V2exUrl = { kind: 'node', node: 'Python' }

    expect(parseV2exUrl('https://www.v2ex.com/go/Python')).toEqual(expected)
  })

  it('should return the member for a member page', () => {
    const expected: V2exUrl = { kind: 'member', username: 'Alice' }

    expect(parseV2exUrl('https://www.v2ex.com/member/Alice')).toEqual(expected)
  })

  it('should return the tab for a tab query', () => {
    const expected: V2exUrl = { kind: 'tab', tab: 'tech' }

    expect(parseV2exUrl('https://www.v2ex.com/?tab=tech')).toEqual(expected)
  })

  it('should return the home page for the root', () => {
    const expected: V2exUrl = { kind: 'home' }

    expect(parseV2exUrl('https://www.v2ex.com/')).toEqual(expected)
  })
})

describe('v2exHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://www.v2ex.com/'],
      [false, 'https://example.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(v2exHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    const indexFeed: DiscoverUriEntry = {
      uri: 'https://www.v2ex.com/index.xml',
      hint: { key: 'v2ex:index', label: 'Index' },
    }

    it('should return empty array for a URL outside V2EX', () => {
      expect(v2exHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return index feed for root page', () => {
      const value = 'https://www.v2ex.com/'
      const expected = [
        {
          uri: 'https://www.v2ex.com/index.xml',
          hint: { key: 'v2ex:index', label: 'Index' },
        },
      ]

      expect(v2exHandler.resolve(value)).toEqual(expected)
    })

    it('should return node feed for node page', () => {
      const value = 'https://www.v2ex.com/go/programmer'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.v2ex.com/feed/programmer.xml',
          hint: { key: 'v2ex:node', label: 'Node' },
        },
        indexFeed,
      ]

      expect(v2exHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a node as the page writes it', async () => {
      const value = 'https://www.v2ex.com/go/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.v2ex.com/feed/c+plus.xml',
        hint: { key: 'v2ex:node', label: 'Node' },
      }
      const [nodeFeed] = await v2exHandler.resolve(value)

      expect(nodeFeed).toEqual(expected)
    })

    it('should return member feed for member page', () => {
      const value = 'https://www.v2ex.com/member/alice'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.v2ex.com/feed/member/alice.xml',
          hint: { key: 'v2ex:member', label: 'Member' },
        },
        indexFeed,
      ]

      expect(v2exHandler.resolve(value)).toEqual(expected)
    })

    it('should return tab feed for tab page', () => {
      const value = 'https://www.v2ex.com/?tab=tech'
      const expected = [
        {
          uri: 'https://www.v2ex.com/feed/tab/tech.xml',
          hint: { key: 'v2ex:tab', label: 'Tab' },
        },
        { uri: 'https://www.v2ex.com/index.xml', hint: { key: 'v2ex:index', label: 'Index' } },
      ]

      expect(v2exHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the member hint for a member feed without www', () => {
      const value = 'https://v2ex.com/feed/member/alicelucky.xml'
      const expected: DiscoverUriHint = { key: 'v2ex:member', label: 'Member' }

      expect(v2exHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
