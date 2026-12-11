import { describe, expect, it } from 'bun:test'
import { getNodebbBase, isNodebbHeaders, nodebbHandler } from './nodebb.js'

const nodebbHeaders = new Headers({ 'x-powered-by': 'NodeBB' })

describe('isNodebbHeaders', () => {
  it('should return true for the NodeBB powered-by header', () => {
    expect(isNodebbHeaders(nodebbHeaders)).toBe(true)
  })

  it('should return false when the header is absent', () => {
    expect(isNodebbHeaders(new Headers())).toBe(false)
    expect(isNodebbHeaders(new Headers({ 'x-powered-by': 'Express' }))).toBe(false)
  })
})

describe('getNodebbBase', () => {
  it('should return the relative path the config prints', () => {
    const value =
      '<script>var config = {"relative_path":"/forum","upload_url":"/assets/uploads"}</script>'

    expect(getNodebbBase(value)).toBe('/forum')
  })

  it('should return an empty path without content', () => {
    expect(getNodebbBase(undefined)).toBe('')
  })

  it('should return an empty path for an empty relative path', () => {
    const value =
      '<script>var config = {"relative_path":"","upload_url":"/assets/uploads"}</script>'

    expect(getNodebbBase(value)).toBe('')
  })
})

describe('nodebbHandler', () => {
  describe('match', () => {
    it('should match a NodeBB page', () => {
      expect(nodebbHandler.match('https://example.org/', { headers: nodebbHeaders })).toBe(true)
    })

    it('should not match without the header', () => {
      expect(nodebbHandler.match('https://example.org/', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL that does not parse', () => {
      expect(nodebbHandler.resolve('not-a-url', {})).toHaveLength(0)
    })

    it('should return the feeds under the sub-path the page config names', () => {
      const value = 'https://example.org/forum/topic/12/hello'
      const content =
        '<script>var config = {"relative_path":"/forum","upload_url":"/assets"}</script>'
      const expected = [
        {
          uri: 'https://example.org/forum/topic/12.rss',
          hint: { key: 'nodebb:topic', label: 'Topic' },
        },
        {
          uri: 'https://example.org/forum/recent.rss',
          hint: { key: 'nodebb:recent', label: 'Recent' },
        },
        {
          uri: 'https://example.org/forum/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the topic, category and site feeds for a topic under a category', () => {
      const value = 'https://example.org/category/3/topic/42'
      const expected = [
        {
          uri: 'https://example.org/topic/42.rss',
          hint: { key: 'nodebb:topic', label: 'Topic' },
        },
        {
          uri: 'https://example.org/category/3.rss',
          hint: { key: 'nodebb:category', label: 'Category' },
        },
        {
          uri: 'https://example.org/recent.rss',
          hint: { key: 'nodebb:recent', label: 'Recent' },
        },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the category feed for a capitalized category segment', () => {
      const value = 'https://example.org/Category/2/general'
      const expected = [
        {
          uri: 'https://example.org/category/2.rss',
          hint: { key: 'nodebb:category', label: 'Category' },
        },
        {
          uri: 'https://example.org/recent.rss',
          hint: { key: 'nodebb:recent', label: 'Recent' },
        },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the site feeds', () => {
      const value = 'https://example.org/'
      const expected = [
        { uri: 'https://example.org/recent.rss', hint: { key: 'nodebb:recent', label: 'Recent' } },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, {})).toEqual(expected)
    })

    it('should add the category feed on a category page', () => {
      const value = 'https://example.org/category/2/general'
      const expected = [
        {
          uri: 'https://example.org/category/2.rss',
          hint: { key: 'nodebb:category', label: 'Category' },
        },
        { uri: 'https://example.org/recent.rss', hint: { key: 'nodebb:recent', label: 'Recent' } },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, {})).toEqual(expected)
    })

    it('should add the topic feed on a topic page', () => {
      const value = 'https://example.org/topic/345/a-topic'
      const expected = [
        { uri: 'https://example.org/topic/345.rss', hint: { key: 'nodebb:topic', label: 'Topic' } },
        { uri: 'https://example.org/recent.rss', hint: { key: 'nodebb:recent', label: 'Recent' } },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep a one-digit topic or category id whole', async () => {
      const [topicFeed] = await nodebbHandler.resolve('https://example.org/topic/1', {})
      const [categoryFeed] = await nodebbHandler.resolve('https://example.org/category/1', {})

      expect(topicFeed).toEqual({
        uri: 'https://example.org/topic/1.rss',
        hint: { key: 'nodebb:topic', label: 'Topic' },
      })
      expect(categoryFeed).toEqual({
        uri: 'https://example.org/category/1.rss',
        hint: { key: 'nodebb:category', label: 'Category' },
      })
    })

    it('should return only the site feeds for an id with a letter or another page', () => {
      const expected = [
        { uri: 'https://example.org/recent.rss', hint: { key: 'nodebb:recent', label: 'Recent' } },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      const topicEntries = nodebbHandler.resolve(
        'https://example.org/topic/180abc/who-is-using-nodebb',
        {},
      )
      const categoryEntries = nodebbHandler.resolve(
        'https://example.org/category/2abc/general-discussion',
        {},
      )

      expect(topicEntries).toEqual(expected)
      expect(categoryEntries).toEqual(expected)
      expect(nodebbHandler.resolve('https://example.org/recent', {})).toEqual(expected)
    })

    it('should add the topic feed on a topic page with a capitalized topic segment', () => {
      const value = 'https://example.org/Topic/345/a-topic'
      const expected = [
        { uri: 'https://example.org/topic/345.rss', hint: { key: 'nodebb:topic', label: 'Topic' } },
        { uri: 'https://example.org/recent.rss', hint: { key: 'nodebb:recent', label: 'Recent' } },
        {
          uri: 'https://example.org/popular.rss',
          hint: { key: 'nodebb:popular', label: 'Popular' },
        },
      ]

      expect(nodebbHandler.resolve(value, {})).toEqual(expected)
    })
  })
})
