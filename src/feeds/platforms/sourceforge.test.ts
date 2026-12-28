import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { sourceforgeHandler } from './sourceforge.js'

describe('sourceforgeHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://sourceforge.net/projects/filezilla'],
      [false, 'https://sourceforge.net/about'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(sourceforgeHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    const exampleFeeds: Array<DiscoverUriEntry> = [
      {
        uri: 'https://sourceforge.net/p/example/activity/feed',
        hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'rss' },
      },
      {
        uri: 'https://sourceforge.net/p/example/activity/feed.atom',
        hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'atom' },
      },
      {
        uri: 'https://sourceforge.net/p/example/feed',
        hint: { key: 'sourceforge:project-feed', label: 'Project feed', format: 'rss' },
      },
      {
        uri: 'https://sourceforge.net/p/example/feed.atom',
        hint: { key: 'sourceforge:project-feed', label: 'Project feed', format: 'atom' },
      },
      {
        uri: 'https://sourceforge.net/projects/example/rss',
        hint: { key: 'sourceforge:files', label: 'File releases' },
      },
      {
        uri: 'https://sourceforge.net/p/example/news/feed.rss',
        hint: { key: 'sourceforge:news', label: 'News', format: 'rss' },
      },
      {
        uri: 'https://sourceforge.net/p/example/news/feed.atom',
        hint: { key: 'sourceforge:news', label: 'News', format: 'atom' },
      },
      {
        uri: 'https://sourceforge.net/p/example/discussion/feed',
        hint: { key: 'sourceforge:discussion', label: 'Discussion', format: 'rss' },
      },
      {
        uri: 'https://sourceforge.net/p/example/discussion/feed.atom',
        hint: { key: 'sourceforge:discussion', label: 'Discussion', format: 'atom' },
      },
      {
        uri: 'https://sourceforge.net/p/example/bugs/feed.rss',
        hint: { key: 'sourceforge:bugs', label: 'Bugs', format: 'rss' },
      },
      {
        uri: 'https://sourceforge.net/p/example/bugs/feed.atom',
        hint: { key: 'sourceforge:bugs', label: 'Bugs', format: 'atom' },
      },
    ]

    it('should return all feeds for a project page', () => {
      const value = 'https://sourceforge.net/projects/filezilla'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://sourceforge.net/p/filezilla/activity/feed',
          hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/activity/feed.atom',
          hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/feed',
          hint: { key: 'sourceforge:project-feed', label: 'Project feed', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/feed.atom',
          hint: { key: 'sourceforge:project-feed', label: 'Project feed', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/projects/filezilla/rss',
          hint: { key: 'sourceforge:files', label: 'File releases' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/news/feed.rss',
          hint: { key: 'sourceforge:news', label: 'News', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/news/feed.atom',
          hint: { key: 'sourceforge:news', label: 'News', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/discussion/feed',
          hint: { key: 'sourceforge:discussion', label: 'Discussion', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/discussion/feed.atom',
          hint: { key: 'sourceforge:discussion', label: 'Discussion', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/bugs/feed.rss',
          hint: { key: 'sourceforge:bugs', label: 'Bugs', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/filezilla/bugs/feed.atom',
          hint: { key: 'sourceforge:bugs', label: 'Bugs', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a project as the page writes it', async () => {
      const value = 'https://sourceforge.net/projects/c+plus/'
      const expected: DiscoverUriEntry = {
        uri: 'https://sourceforge.net/p/c+plus/activity/feed',
        hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'rss' },
      }
      const [activityFeed] = await sourceforgeHandler.resolve(value)

      expect(activityFeed).toEqual(expected)
    })

    it('should return the thread feeds for a discussion thread page', () => {
      const value = 'https://sourceforge.net/p/example/discussion/12345/thread/abc123/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://sourceforge.net/p/example/activity/feed',
          hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/activity/feed.atom',
          hint: { key: 'sourceforge:activity', label: 'Recent activity', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/example/feed',
          hint: { key: 'sourceforge:project-feed', label: 'Project feed', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/feed.atom',
          hint: { key: 'sourceforge:project-feed', label: 'Project feed', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/projects/example/rss',
          hint: { key: 'sourceforge:files', label: 'File releases' },
        },
        {
          uri: 'https://sourceforge.net/p/example/news/feed.rss',
          hint: { key: 'sourceforge:news', label: 'News', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/news/feed.atom',
          hint: { key: 'sourceforge:news', label: 'News', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/example/discussion/feed',
          hint: { key: 'sourceforge:discussion', label: 'Discussion', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/discussion/feed.atom',
          hint: { key: 'sourceforge:discussion', label: 'Discussion', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/example/bugs/feed.rss',
          hint: { key: 'sourceforge:bugs', label: 'Bugs', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/bugs/feed.atom',
          hint: { key: 'sourceforge:bugs', label: 'Bugs', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/example/discussion/12345/thread/abc123/feed',
          hint: { key: 'sourceforge:discussion-thread', label: 'Thread', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/discussion/12345/thread/abc123/feed.atom',
          hint: { key: 'sourceforge:discussion-thread', label: 'Thread', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the folder feed for a files subfolder page', () => {
      const value = 'https://sourceforge.net/projects/example/files/Win%2064/'
      const expected: Array<DiscoverUriEntry> = [
        ...exampleFeeds,
        {
          uri: 'https://sourceforge.net/projects/example/rss?path=/Win%2064',
          hint: { key: 'sourceforge:files-folder', label: 'Folder file releases' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the forum feeds for a discussion forum page', () => {
      const value = 'https://sourceforge.net/p/example/discussion/12345/'
      const expected: Array<DiscoverUriEntry> = [
        ...exampleFeeds,
        {
          uri: 'https://sourceforge.net/p/example/discussion/12345/feed',
          hint: { key: 'sourceforge:discussion-forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/discussion/12345/feed.atom',
          hint: { key: 'sourceforge:discussion-forum', label: 'Forum', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the tool and page feeds for a wiki page', () => {
      const value = 'https://sourceforge.net/p/example/wiki/Home/'
      const expected: Array<DiscoverUriEntry> = [
        ...exampleFeeds,
        {
          uri: 'https://sourceforge.net/p/example/wiki/feed.rss',
          hint: { key: 'sourceforge:tool', label: 'Tool changes', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/wiki/feed.atom',
          hint: { key: 'sourceforge:tool', label: 'Tool changes', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/p/example/wiki/Home/feed.rss',
          hint: { key: 'sourceforge:tool-page', label: 'Page changes', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/wiki/Home/feed.atom',
          hint: { key: 'sourceforge:tool-page', label: 'Page changes', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the tool feeds for a code tree page', () => {
      const value = 'https://sourceforge.net/p/example/code/HEAD/tree/'
      const expected: Array<DiscoverUriEntry> = [
        ...exampleFeeds,
        {
          uri: 'https://sourceforge.net/p/example/code/feed.rss',
          hint: { key: 'sourceforge:tool', label: 'Tool changes', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/code/feed.atom',
          hint: { key: 'sourceforge:tool', label: 'Tool changes', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the page feeds without a tool feed for a ticket page', () => {
      const value = 'https://sourceforge.net/p/example/bugs/2500/'
      const expected: Array<DiscoverUriEntry> = [
        ...exampleFeeds,
        {
          uri: 'https://sourceforge.net/p/example/bugs/2500/feed.rss',
          hint: { key: 'sourceforge:tool-page', label: 'Page changes', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/p/example/bugs/2500/feed.atom',
          hint: { key: 'sourceforge:tool-page', label: 'Page changes', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the project feeds alone for a tool with rows of its own', () => {
      const value = 'https://sourceforge.net/p/example/news/'

      expect(sourceforgeHandler.resolve(value)).toEqual(exampleFeeds)
    })

    it('should return the user feeds alone for a user page', () => {
      const value = 'https://sourceforge.net/u/example/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://sourceforge.net/u/example/feed',
          hint: { key: 'sourceforge:user', label: 'User feed', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/u/example/feed.atom',
          hint: { key: 'sourceforge:user', label: 'User feed', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return the user and tool feeds for a tool page of a user', () => {
      const value = 'https://sourceforge.net/u/example/blog/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://sourceforge.net/u/example/feed',
          hint: { key: 'sourceforge:user', label: 'User feed', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/u/example/feed.atom',
          hint: { key: 'sourceforge:user', label: 'User feed', format: 'atom' },
        },
        {
          uri: 'https://sourceforge.net/u/example/blog/feed',
          hint: { key: 'sourceforge:user-tool', label: 'User tool changes', format: 'rss' },
        },
        {
          uri: 'https://sourceforge.net/u/example/blog/feed.atom',
          hint: { key: 'sourceforge:user-tool', label: 'User tool changes', format: 'atom' },
        },
      ]

      expect(sourceforgeHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for root page', () => {
      const value = 'https://sourceforge.net'

      expect(sourceforgeHandler.resolve(value)).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the bugs key for a bugs feed without an extension', () => {
      const value = 'https://sourceforge.net/p/example/bugs/feed'
      const expected: DiscoverUriHint = { key: 'sourceforge:bugs', label: 'Bugs', format: 'rss' }

      expect(sourceforgeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
