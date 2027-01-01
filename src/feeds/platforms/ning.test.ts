import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { isNing3Html, isNingHtml, ningHandler } from './ning.js'

const ningHtml = `
  <link
    rel="stylesheet"
    type="text/css"
    href="https://static.ning.com/socialnetworkmain/widgets/index/css/common-ie7.css?xn_version=2712659298"
  />
`
const ning3Html = `
  <script
    type="text/javascript"
    src="https://static.ning.com/examplenetwork/widgets/lib/core.min.js?xn_version=202609250855"
  ></script>
`
const ning3SectionHtml = `
  ${ning3Html}
  <link
    rel="alternate"
    type="application/rss+xml"
    title="Latest Activity on Example"
    href="https://example.com/activity/log/rss?sitePageId=7447824%3ASitePage%3A1786336"
  />
  <h3 class="module-name">
    <a href="https://example.com/profiles/blogs?sort=newestPosts">Blog</a>
  </h3>
  <a href="https://example.com/profiles/blogs/a-first-post">A first post</a>
  <a href="https://example.com/profiles/blogs?sort=newestPosts" class="pull-right">View All</a>
  <h3 class="module-name" data-ux="all-discussions">
    <a href="https://example.com/discussion-forums?sort=latestActivity">Discussions</a>
  </h3>
`
const ning3Headers = new Headers({
  'set-cookie': 'ning_session=abc; Path=/; Secure; HttpOnly',
  'x-xn-trace-token': '6b9ded418fab73c935d473816927c313',
})

describe('isNingHtml', () => {
  it('should return true for the classic asset path', () => {
    expect(isNingHtml(ningHtml)).toBe(true)
  })

  it('should return false for a Ning 3 network', () => {
    expect(isNingHtml(ning3Html)).toBe(false)
  })

  it('should return false for empty content', () => {
    expect(isNingHtml('')).toBe(false)
  })
})

describe('isNing3Html', () => {
  it('should return true for a Ning 3 page that links a section', () => {
    expect(isNing3Html(ning3SectionHtml)).toBe(true)
  })

  it('should return false for a Ning 3 page that links no section', () => {
    expect(isNing3Html(ning3Html)).toBe(false)
  })

  it('should return false for a Ning 3 page with its sort links in a select', () => {
    const value = `
      ${ning3Html}
      <option value="https://example.com/forum/topics?sort=newestPosts">Newest Discussions</option>
    `

    expect(isNing3Html(value)).toBe(false)
  })

  it('should return false for a section link without the Ning 3 assets', () => {
    const value = '<a href="https://example.com/profiles/blogs?sort=newestPosts">Blog</a>'

    expect(isNing3Html(value)).toBe(false)
  })

  it('should return false for a classic network', () => {
    const value = `
      <script src="https://static.ning.com/socialnetworkmain/widgets/lib/core.min.js"></script>
      <a href="https://example.com/profiles/blogs?sort=newestPosts">Blog</a>
    `

    expect(isNing3Html(value)).toBe(false)
  })
})

describe('ningHandler', () => {
  describe('match', () => {
    it('should match a classic Ning page', () => {
      expect(ningHandler.match('https://example.com/', { content: ningHtml })).toBe(true)
    })

    it('should not match without content', () => {
      expect(ningHandler.match('https://example.ning.com/')).toBe(false)
    })

    it('should match a Ning 3 page that links a section', () => {
      expect(ningHandler.match('https://example.com/', { content: ning3SectionHtml })).toBe(true)
    })

    it('should not match a Ning 3 page that links no section', () => {
      const isMatch = ningHandler.match('https://example.ning.com/', {
        content: ning3Html,
        headers: ning3Headers,
      })

      expect(isMatch).toBe(false)
    })
  })

  describe('resolve', () => {
    const siteFeeds: Array<DiscoverUriEntry> = [
      {
        uri: 'https://example.ning.com/activity/log/list?fmt=rss',
        hint: { key: 'ning:activity', label: 'Latest activity' },
      },
      {
        uri: 'https://example.ning.com/profiles/blog/feed?xn_auth=no',
        hint: { key: 'ning:blog', label: 'Blog posts' },
      },
      {
        uri: 'https://example.ning.com/profiles/blog/feed?promoted=1&xn_auth=no',
        hint: { key: 'ning:blog-featured', label: 'Featured blog posts' },
      },
      {
        uri: 'https://example.ning.com/forum/topic/list?feed=yes&xn_auth=no',
        hint: { key: 'ning:forum', label: 'Forum' },
      },
      {
        uri: 'https://example.ning.com/forum/topic/list?featured=1&feed=yes&xn_auth=no',
        hint: { key: 'ning:forum-featured', label: 'Featured topics' },
      },
      {
        uri: 'https://example.ning.com/profiles/friend/feed?xn_auth=no',
        hint: { key: 'ning:members', label: 'Members' },
      },
      {
        uri: 'https://example.ning.com/profiles/friend/feed?xn_auth=no&featured=1',
        hint: { key: 'ning:members-featured', label: 'Featured members' },
      },
      {
        uri: 'https://example.ning.com/photo/photo/rss?xn_auth=no',
        hint: { key: 'ning:photos', label: 'Photos' },
      },
      {
        uri: 'https://example.ning.com/photo/photo/listFeatured?rss=yes&xn_auth=no',
        hint: { key: 'ning:photos-featured', label: 'Featured photos' },
      },
      {
        uri: 'https://example.ning.com/video/video/rss?xn_auth=no',
        hint: { key: 'ning:videos', label: 'Videos' },
      },
      {
        uri: 'https://example.ning.com/video/video/rss?xn_auth=no&featured=1',
        hint: { key: 'ning:videos-featured', label: 'Featured videos' },
      },
      {
        uri: 'https://example.ning.com/events/event/feed?xn_auth=no',
        hint: { key: 'ning:events', label: 'Events' },
      },
      {
        uri: 'https://example.ning.com/groups/group/feed?xn_auth=no',
        hint: { key: 'ning:groups', label: 'Groups' },
      },
      {
        uri: 'https://example.ning.com/groups/group/feed?xn_auth=no&featured=1',
        hint: { key: 'ning:groups-featured', label: 'Featured groups' },
      },
      {
        uri: 'https://example.ning.com/page/page/list?feed=yes&xn_auth=no',
        hint: { key: 'ning:pages', label: 'Pages' },
      },
      {
        uri: 'https://example.ning.com/notes/index/feed?xn_auth=no',
        hint: { key: 'ning:notes', label: 'Notes' },
      },
    ]

    it('should return empty array for a URL that does not parse', () => {
      expect(ningHandler.resolve('not-a-url')).toHaveLength(0)
    })

    it('should return the site feeds and the site-wide lists for the home page', () => {
      const value = 'https://example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/activity/log/list?fmt=rss',
          hint: { key: 'ning:activity', label: 'Latest activity' },
        },
        {
          uri: 'https://example.com/profiles/blog/feed?xn_auth=no',
          hint: { key: 'ning:blog', label: 'Blog posts' },
        },
        {
          uri: 'https://example.com/profiles/blog/feed?promoted=1&xn_auth=no',
          hint: { key: 'ning:blog-featured', label: 'Featured blog posts' },
        },
        {
          uri: 'https://example.com/forum/topic/list?feed=yes&xn_auth=no',
          hint: { key: 'ning:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.com/forum/topic/list?featured=1&feed=yes&xn_auth=no',
          hint: { key: 'ning:forum-featured', label: 'Featured topics' },
        },
        {
          uri: 'https://example.com/profiles/friend/feed?xn_auth=no',
          hint: { key: 'ning:members', label: 'Members' },
        },
        {
          uri: 'https://example.com/profiles/friend/feed?xn_auth=no&featured=1',
          hint: { key: 'ning:members-featured', label: 'Featured members' },
        },
        {
          uri: 'https://example.com/photo/photo/rss?xn_auth=no',
          hint: { key: 'ning:photos', label: 'Photos' },
        },
        {
          uri: 'https://example.com/photo/photo/listFeatured?rss=yes&xn_auth=no',
          hint: { key: 'ning:photos-featured', label: 'Featured photos' },
        },
        {
          uri: 'https://example.com/video/video/rss?xn_auth=no',
          hint: { key: 'ning:videos', label: 'Videos' },
        },
        {
          uri: 'https://example.com/video/video/rss?xn_auth=no&featured=1',
          hint: { key: 'ning:videos-featured', label: 'Featured videos' },
        },
        {
          uri: 'https://example.com/events/event/feed?xn_auth=no',
          hint: { key: 'ning:events', label: 'Events' },
        },
        {
          uri: 'https://example.com/groups/group/feed?xn_auth=no',
          hint: { key: 'ning:groups', label: 'Groups' },
        },
        {
          uri: 'https://example.com/groups/group/feed?xn_auth=no&featured=1',
          hint: { key: 'ning:groups-featured', label: 'Featured groups' },
        },
        {
          uri: 'https://example.com/page/page/list?feed=yes&xn_auth=no',
          hint: { key: 'ning:pages', label: 'Pages' },
        },
        {
          uri: 'https://example.com/notes/index/feed?xn_auth=no',
          hint: { key: 'ning:notes', label: 'Notes' },
        },
      ]

      expect(ningHandler.resolve(value)).toEqual(expected)
    })

    it('should return the topic feed before the site feeds and lists for a topic page', () => {
      const value = 'https://example.ning.com/forum/topics/tour-and-travel'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ning.com/forum/topics/tour-and-travel?feed=yes&xn_auth=no',
          hint: { key: 'ning:topic', label: 'Topic' },
        },
        {
          uri: 'https://example.ning.com/activity/log/list?fmt=rss',
          hint: { key: 'ning:activity', label: 'Latest activity' },
        },
        {
          uri: 'https://example.ning.com/profiles/blog/feed?xn_auth=no',
          hint: { key: 'ning:blog', label: 'Blog posts' },
        },
        {
          uri: 'https://example.ning.com/profiles/blog/feed?promoted=1&xn_auth=no',
          hint: { key: 'ning:blog-featured', label: 'Featured blog posts' },
        },
        {
          uri: 'https://example.ning.com/forum/topic/list?feed=yes&xn_auth=no',
          hint: { key: 'ning:forum', label: 'Forum' },
        },
        {
          uri: 'https://example.ning.com/forum/topic/list?featured=1&feed=yes&xn_auth=no',
          hint: { key: 'ning:forum-featured', label: 'Featured topics' },
        },
        {
          uri: 'https://example.ning.com/profiles/friend/feed?xn_auth=no',
          hint: { key: 'ning:members', label: 'Members' },
        },
        {
          uri: 'https://example.ning.com/profiles/friend/feed?xn_auth=no&featured=1',
          hint: { key: 'ning:members-featured', label: 'Featured members' },
        },
        {
          uri: 'https://example.ning.com/photo/photo/rss?xn_auth=no',
          hint: { key: 'ning:photos', label: 'Photos' },
        },
        {
          uri: 'https://example.ning.com/photo/photo/listFeatured?rss=yes&xn_auth=no',
          hint: { key: 'ning:photos-featured', label: 'Featured photos' },
        },
        {
          uri: 'https://example.ning.com/video/video/rss?xn_auth=no',
          hint: { key: 'ning:videos', label: 'Videos' },
        },
        {
          uri: 'https://example.ning.com/video/video/rss?xn_auth=no&featured=1',
          hint: { key: 'ning:videos-featured', label: 'Featured videos' },
        },
        {
          uri: 'https://example.ning.com/events/event/feed?xn_auth=no',
          hint: { key: 'ning:events', label: 'Events' },
        },
        {
          uri: 'https://example.ning.com/groups/group/feed?xn_auth=no',
          hint: { key: 'ning:groups', label: 'Groups' },
        },
        {
          uri: 'https://example.ning.com/groups/group/feed?xn_auth=no&featured=1',
          hint: { key: 'ning:groups-featured', label: 'Featured groups' },
        },
        {
          uri: 'https://example.ning.com/page/page/list?feed=yes&xn_auth=no',
          hint: { key: 'ning:pages', label: 'Pages' },
        },
        {
          uri: 'https://example.ning.com/notes/index/feed?xn_auth=no',
          hint: { key: 'ning:notes', label: 'Notes' },
        },
      ]

      expect(ningHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a topic as the page writes it', async () => {
      const value = 'https://example.ning.com/forum/topics/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.ning.com/forum/topics/c+plus?feed=yes&xn_auth=no',
        hint: { key: 'ning:topic', label: 'Topic' },
      }
      const [topicFeed] = await ningHandler.resolve(value)

      expect(topicFeed).toEqual(expected)
    })

    it('should return the topic and group forum feeds for a group topic page', () => {
      const value = 'https://example.ning.com/group/hikers/forum/topics/a-trail'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ning.com/forum/topics/a-trail?groupUrl=hikers&feed=yes&xn_auth=no',
          hint: { key: 'ning:topic', label: 'Topic' },
        },
        {
          uri: 'https://example.ning.com/group/hikers/forum?feed=yes&xn_auth=no',
          hint: { key: 'ning:forum-group', label: 'Group forum' },
        },
        ...siteFeeds,
      ]

      expect(ningHandler.resolve(value)).toEqual(expected)
    })

    it('should return the group forum feed for a group page', () => {
      const value = 'https://example.ning.com/group/hikers'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.ning.com/group/hikers/forum?feed=yes&xn_auth=no',
          hint: { key: 'ning:forum-group', label: 'Group forum' },
        },
        ...siteFeeds,
      ]

      expect(ningHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('resolve on a Ning 3 network', () => {
    it('should return the declared feed before the sections the page links', () => {
      const value = 'https://example.com/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/activity/log/rss?sitePageId=7447824%3ASitePage%3A1786336',
          hint: { key: 'ning:activity-page', label: 'Page activity' },
        },
        {
          uri: 'https://example.com/profiles/blogs/feed/all',
          hint: { key: 'ning:section', label: 'Section' },
        },
        {
          uri: 'https://example.com/discussion-forums/feed/all',
          hint: { key: 'ning:section', label: 'Section' },
        },
      ]

      expect(ningHandler.resolve(value, { content: ning3SectionHtml })).toEqual(expected)
    })

    it('should leave out an alternate link to a page in another language', () => {
      const value = 'https://example.com/'
      const content = `
        ${ning3Html}
        <link hreflang="de-de" rel="alternate" href="https://example.com/de/" />
        <a href="https://example.com/profiles/blogs?sort=newestPosts">Blog</a>
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/profiles/blogs/feed/all',
          hint: { key: 'ning:section', label: 'Section' },
        },
      ]

      expect(ningHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should encode an escaped section name once', () => {
      const value = 'https://example.com/'
      const content = `
        ${ning3Html}
        <a href="https://example.com/caf%C3%A9-club?sort=newestPosts">Café club</a>
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/caf%C3%A9-club/feed/all',
          hint: { key: 'ning:section', label: 'Section' },
        },
      ]

      expect(ningHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the group sections for a group page', () => {
      const value = 'https://example.com/groups/hikers'
      const content = `
        ${ning3Html}
        <a href="https://example.com/groups/hikers/forum?sort=newestPosts">Forum</a>
      `
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.com/groups/hikers/forum/feed/all',
          hint: { key: 'ning:group-section', label: 'Group section' },
        },
      ]

      expect(ningHandler.resolve(value, { content })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the featured group topics for the featured topics of a group', () => {
      const value =
        'https://example.ning.com/forum/topic/list?featured=1&feed=yes&groupUrl=hikers&xn_auth=no'
      const expected: DiscoverUriHint = {
        key: 'ning:forum-group-featured',
        label: 'Featured group topics',
      }

      expect(ningHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
