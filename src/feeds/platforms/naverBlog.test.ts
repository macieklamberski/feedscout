import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { naverBlogHandler } from './naverBlog.js'

describe('naverBlogHandler', () => {
  describe('match', () => {
    it('should match a Naver Blog URL', () => {
      expect(naverBlogHandler.match('https://blog.naver.com/prologue', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(naverBlogHandler.match('https://naver.com', {})).toBe(false)
    })

    const unclaimedUrls = [
      'https://blog.naver.com/BlogList.naver',
      'https://blog.naver.com/',
      'https://naver.com/prologue',
    ]

    it.each(unclaimedUrls)('should not match %s', (value) => {
      expect(naverBlogHandler.match(value, {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return feed URL for blog', () => {
      const value = 'https://blog.naver.com/prologue'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://rss.blog.naver.com/prologue.xml',
          hint: { key: 'naver-blog:blog', label: 'Blog', format: 'rss' },
        },
        {
          uri: 'https://rss.blog.naver.com/prologue.xml?rss=1.0',
          hint: { key: 'naver-blog:blog', label: 'Blog', format: 'rdf' },
        },
        {
          uri: 'https://rss.blog.naver.com/prologue.xml?atom=0.3',
          hint: { key: 'naver-blog:blog', label: 'Blog', format: 'atom' },
        },
      ]

      expect(naverBlogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a blog id as the page writes it', async () => {
      const value = 'https://blog.naver.com/alice+bob'
      const expected: DiscoverUriEntry = {
        uri: 'https://rss.blog.naver.com/alice+bob.xml',
        hint: { key: 'naver-blog:blog', label: 'Blog', format: 'rss' },
      }
      const [blogFeed] = await naverBlogHandler.resolve(value, {})

      expect(blogFeed).toEqual(expected)
    })

    it('should return the blog feed URL for a post', () => {
      const value = 'https://blog.naver.com/prologue/223000000000'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://rss.blog.naver.com/prologue.xml',
          hint: { key: 'naver-blog:blog', label: 'Blog', format: 'rss' },
        },
        {
          uri: 'https://rss.blog.naver.com/prologue.xml?rss=1.0',
          hint: { key: 'naver-blog:blog', label: 'Blog', format: 'rdf' },
        },
        {
          uri: 'https://rss.blog.naver.com/prologue.xml?atom=0.3',
          hint: { key: 'naver-blog:blog', label: 'Blog', format: 'atom' },
        },
      ]

      expect(naverBlogHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for the root', () => {
      expect(naverBlogHandler.resolve('https://blog.naver.com/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the blog hint for a feed under the blogRss.nhn script', () => {
      const value = 'https://rss.blog.naver.com/rss/blogRss.nhn?blogId=alice'
      const expected: DiscoverUriHint = { key: 'naver-blog:blog', label: 'Blog', format: 'rss' }

      expect(naverBlogHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed under the blogRss.nhn script as itself', async () => {
      const value = 'https://rss.blog.naver.com/rss/blogRss.nhn?blogId=alice'
      const hint: DiscoverUriHint = { key: 'naver-blog:blog', label: 'Blog', format: 'rss' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [naverBlogHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})
