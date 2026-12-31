import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { isLobstersHeaders, isLobstersHtml, lobstersHandler } from './lobsters.js'

const lobstersHtml = `
  <ol class="stories list">
    <li id="story_9edfem" data-shortid="9edfem" class="story">
      <div class="story_liner"></div>
    </li>
  </ol>
`

describe('lobstersHandler', () => {
  describe('isLobstersHtml', () => {
    it('should return true for a story of a list', () => {
      expect(isLobstersHtml(lobstersHtml)).toBe(true)
    })

    it('should return false for a list item with another id', () => {
      const value = '<ul><li id="post_9edfem" data-shortid="9edfem">Link</li></ul>'

      expect(isLobstersHtml(value)).toBe(false)
    })

    it('should return false for a story id without its short id', () => {
      const value = '<ul><li id="story_9edfem">Story</li></ul>'

      expect(isLobstersHtml(value)).toBe(false)
    })
  })

  describe('isLobstersHeaders', () => {
    it('should return true for the Lobsters session cookie', () => {
      const value = new Headers({ 'set-cookie': 'lobster_trap=abc; path=/; secure; httponly' })

      expect(isLobstersHeaders(value)).toBe(true)
    })

    it('should return false for the session cookie of another Rails app', () => {
      const value = new Headers({ 'set-cookie': '_example_session=abc; path=/; secure; httponly' })

      expect(isLobstersHeaders(value)).toBe(false)
    })
  })

  describe('match', () => {
    const values = [
      'https://example.com/',
      'https://example.com/t/android',
      'https://example.com/domains/example.org',
      'https://example.com/newest',
      'https://example.com/top/1m',
      'https://example.com/categories/topic',
    ]

    it.each(values)('should match %s with Lobsters content', (value) => {
      expect(lobstersHandler.match(value, { content: lobstersHtml })).toBe(true)
    })

    it('should match a user page on another host by the session cookie alone', () => {
      const value = {
        content: '<html><head><title>User alice</title></head></html>',
        headers: new Headers({ 'set-cookie': 'lobster_trap=abc; path=/; secure; httponly' }),
      }

      expect(lobstersHandler.match('https://example.com/~alice', value)).toBe(true)
    })

    it('should match a Lobsters URL', () => {
      expect(lobstersHandler.match('https://lobste.rs/')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(lobstersHandler.match('https://example.com/lobsters')).toBe(false)
    })
  })

  describe('resolve', () => {
    const storiesFeed: DiscoverUriEntry = {
      uri: 'https://lobste.rs/rss',
      hint: { key: 'lobsters:stories', label: 'Stories' },
    }
    const newestFeed: DiscoverUriEntry = {
      uri: 'https://lobste.rs/newest.rss',
      hint: { key: 'lobsters:newest', label: 'Newest' },
    }
    const commentsFeed: DiscoverUriEntry = {
      uri: 'https://lobste.rs/comments.rss',
      hint: { key: 'lobsters:comments', label: 'Comments' },
    }

    it('should return the feeds of a tag page on the host of another site', () => {
      const value = 'https://www.example.com/t/android'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.example.com/t/android.rss',
          hint: { key: 'lobsters:tag', label: 'Tag' },
        },
        {
          uri: 'https://www.example.com/rss',
          hint: { key: 'lobsters:stories', label: 'Stories' },
        },
        {
          uri: 'https://www.example.com/newest.rss',
          hint: { key: 'lobsters:newest', label: 'Newest' },
        },
        {
          uri: 'https://www.example.com/comments.rss',
          hint: { key: 'lobsters:comments', label: 'Comments' },
        },
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return main RSS feed for homepage', () => {
      const value = 'https://lobste.rs/'
      const expected = [storiesFeed, newestFeed, commentsFeed]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return newest RSS feed for newest page', () => {
      const value = 'https://lobste.rs/newest'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://lobste.rs/newest.rss', hint: { key: 'lobsters:newest', label: 'Newest' } },
        storiesFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return tag RSS feed for single tag page', () => {
      const value = 'https://lobste.rs/t/programming'
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://lobste.rs/t/programming.rss', hint: { key: 'lobsters:tag', label: 'Tag' } },
        storiesFeed,
        newestFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return category RSS feed for category page', () => {
      const value = 'https://lobste.rs/categories/compsci'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://lobste.rs/categories/compsci.rss',
          hint: { key: 'lobsters:category', label: 'Category' },
        },
        storiesFeed,
        newestFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return domain RSS feed for domain page', () => {
      const value = 'https://lobste.rs/domains/example.com'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://lobste.rs/domains/example.com.rss',
          hint: { key: 'lobsters:domain', label: 'Domain' },
        },
        storiesFeed,
        newestFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return user stories feed for user page', () => {
      const value = 'https://lobste.rs/~bob'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://lobste.rs/~bob/stories.rss',
          hint: { key: 'lobsters:user-stories', label: 'User stories' },
        },
        storiesFeed,
        newestFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return top stories feed for top page', () => {
      const value = 'https://lobste.rs/top'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://lobste.rs/top/1w.rss',
          hint: { key: 'lobsters:top', label: 'Top stories' },
        },
        storiesFeed,
        newestFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return top stories feed with period', () => {
      const value = 'https://lobste.rs/top/1d'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://lobste.rs/top/1d.rss',
          hint: { key: 'lobsters:top', label: 'Top stories' },
        },
        storiesFeed,
        newestFeed,
        commentsFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })

    it('should return comments feed for comments page', () => {
      const value = 'https://lobste.rs/comments'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://lobste.rs/comments.rss',
          hint: { key: 'lobsters:comments', label: 'Comments' },
        },
        storiesFeed,
        newestFeed,
      ]

      expect(lobstersHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the top hint for a top feed with its period', () => {
      const value = 'https://lobste.rs/top/1w/rss'
      const expected: DiscoverUriHint = { key: 'lobsters:top', label: 'Top stories' }

      expect(lobstersHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
