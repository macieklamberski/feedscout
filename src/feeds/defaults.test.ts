import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../common/types.js'
import { discoverUrisFromHeaders } from '../common/uris/headers/index.js'
import { discoverUrisFromHtml } from '../common/uris/html/index.js'
import { discoverUrisFromPlatform } from '../common/uris/platform/index.js'
import { defaultHeadersOptions, defaultHtmlOptions, defaultPlatformOptions } from './defaults.js'

// A page of each deprecated platform, with the content its handler would read feeds from.
const deprecatedPlatformPages: Array<[string, string]> = [
  ['https://www.goodreads.com/user/show/1-alice-smith', ''],
  ['https://www.reddit.com/r/programming', ''],
  ['https://alice.blogs.sapo.pt/', ''],
  [
    'https://creators.spotify.com/pod/profile/example/',
    '<a href="https://anchor.fm/s/114f072a0/podcast/rss">RSS</a>',
  ],
]

describe('defaultPlatformOptions', () => {
  it.each(deprecatedPlatformPages)(
    'should generate no feed for a deprecated platform page %s',
    async (baseUrl, content) => {
      const options = {
        ...defaultPlatformOptions,
        baseUrl,
      }
      const expected: Array<DiscoverUriEntry> = []

      expect(await discoverUrisFromPlatform(content, undefined, options)).toEqual(expected)
    },
  )
})

describe('defaultHtmlOptions ignores subscribe/share links that wrap a feed URL', () => {
  const wrappers = [
    'https://add.example.org/content?url=http%3A%2F%2Fexample.com%2Ffeed',
    'https://www.example.org/subscribe.php?url=http%3A%2F%2Fexample.com%2Ffeed',
    'https://podcasts.example.org/?feed=aHR0cDovL2V4YW1wbGUuY29tL2ZlZWQ',
    'http://api.example.org/api/click?u=http%3A%2F%2Fexample.com%2Ffeed',
    'http://share.example.org/feed.php?h1=http%3A%2F%2Fexample.com%2Ffeed',
  ]

  it.each(wrappers)('should ignore %s', (href) => {
    const value = `<a href="${href}">Subscribe via RSS</a>`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should still discover a same-site feed link matched by label', () => {
    const value = '<a href="https://example.com/feed">RSS</a>'
    const expected = ['https://example.com/feed']

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should still discover a WordPress query feed (no embedded URL)', () => {
    const value = '<a href="https://example.com/?feed=rss">RSS</a>'
    const expected = ['https://example.com/?feed=rss']

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})

// The address of a page in the WordPress REST API, with pretty and with plain permalinks.
const wordpressApiUrls = [
  'https://example.com/wp-json/wp/v2/pages/2',
  'https://example.com/index.php?rest_route=/wp/v2/pages/2',
  'https://example.com/index.php?rest_route=%2Fwp%2Fv2%2Fpages%2F2',
]

// Other addresses a site declares as a JSON or an RSS alternate.
const declaredFeedUrls: Array<[string, string]> = [
  ['https://example.com/feed.json', 'application/json'],
  ['https://example.com/index.php?rest_route=/news/v1/feed.json', 'application/json'],
  ['https://example.com/rss?source=https://example.org/posts', 'application/rss+xml'],
  ['https://example.com/rss?source=https://example.org/wp-json/wp/v2/posts', 'application/rss+xml'],
  [
    'https://example.com/rss?source=https://example.org/?rest_route=/wp/v2/posts',
    'application/rss+xml',
  ],
]

describe('defaultHtmlOptions ignores the WordPress API link of a page', () => {
  it.each(wordpressApiUrls)('should ignore a declared link to %s', (href) => {
    const value = `<link rel="alternate" title="JSON" type="application/json" href="${href}" />`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it.each(wordpressApiUrls)('should ignore an anchor to %s', (href) => {
    const value = `<a href="${href}">JSON feed</a>`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it.each(declaredFeedUrls)('should still discover a declared link to %s', (href, type) => {
    const value = `<link rel="alternate" type="${type}" href="${href}" />`
    const expected = [href]

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})

describe('defaultHeadersOptions ignores the WordPress API link of a page', () => {
  it.each(wordpressApiUrls)('should ignore a declared link to %s', (href) => {
    const value = new Headers({
      link: `<${href}>; rel="alternate"; title="JSON"; type="application/json"`,
    })
    const expected: Array<string> = []

    expect(discoverUrisFromHeaders(value, defaultHeadersOptions)).toEqual(expected)
  })

  it.each(declaredFeedUrls)('should still discover a declared link to %s', (href, type) => {
    const value = new Headers({ link: `<${href}>; rel="alternate"; type="${type}"` })
    const expected = [href]

    expect(discoverUrisFromHeaders(value, defaultHeadersOptions)).toEqual(expected)
  })
})

describe('defaultHtmlOptions matches feed path segments in the pathname only', () => {
  it('should discover an anchor with a feed segment in the path', () => {
    const value = '<a href="https://example.com/rss/news.xml"><svg></svg></a>'
    const expected = ['https://example.com/rss/news.xml']

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should ignore a feed segment that only appears in the query string', () => {
    const value = '<a href="https://example.com/share?p=/rss/news"><svg></svg></a>'
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})

describe('defaultHtmlOptions reads the alt text of an image in a link', () => {
  const feedLabels = ['RSS', 'Atom feed', 'Subscribe to our rss-feed']
  const otherLabels = ['Karin Persson', 'Anatomy chart', 'Newsfeed', '']

  it.each(feedLabels)('should discover a link whose image says "%s"', (alt) => {
    const value = `<a href="https://example.com/export"><img src="/icon.png" alt="${alt}"></a>`
    const expected = ['https://example.com/export']

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it.each(otherLabels)('should ignore a link whose image says "%s"', (alt) => {
    const value = `<a href="https://example.com/export"><img src="/icon.png" alt="${alt}"></a>`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should ignore an image after the link has closed', () => {
    const value = '<a href="https://example.com/about">About</a><img src="/icon.png" alt="RSS">'
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})

describe('defaultHtmlOptions does not treat "subscribe" alone as a feed label', () => {
  it('should ignore a "Subscribe" link to a podcast app or newsletter', () => {
    const value = '<a href="https://video.example.org/c/example">Subscribe</a>'
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should still discover a "Subscribe via RSS" link via the rss label', () => {
    const value = '<a href="https://example.com/updates">Subscribe via RSS</a>'
    const expected = ['https://example.com/updates']

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})

describe('defaultHtmlOptions reads a feed link by the file its path names', () => {
  const feedFiles = [
    'https://example.com/services/contentfeed.news.landing.rss',
    'https://example.com/categories/modeling.atom',
    'https://example.com/projects/news.atom?key=abc123',
    'https://example.com/RSS.ashx?c=BoardMinutes',
    'https://example.com/syndication.axd',
    'https://example.com/forum/feed.php?f=12',
    'https://example.com/rss2.aspx',
  ]
  const otherFiles = [
    'https://example.com/rec/conf/example.rdf',
    'https://example.com/feedback.php',
    'https://example.com/articles/enterprise_rss.php',
    'https://example.com/download?file=news.rss',
    'https://example.com/news.rss.html',
  ]

  it.each(feedFiles)('should discover %s', (href) => {
    const value = `<a href="${href}">Politics</a>`
    const expected = [href]

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it.each(otherFiles)('should ignore %s', (href) => {
    const value = `<a href="${href}">Politics</a>`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})

describe('defaultHtmlOptions reads a feed link by its feeds subdomain', () => {
  const feedHosts = [
    'http://feeds.feedburner.com/ExampleBlog',
    'https://feeds.acast.com/public/shows/example-show',
    'https://feeds.example.co.uk/news',
  ]
  const otherHosts = [
    'http://feeds.feedburner.com/~r/ExampleBlog/~3/abc123/',
    'https://feeds.feedblitz.com/_/19/713282026/example',
    'http://feeds.wordpress.com/1.0/gocomments/example.wordpress.com/12/',
    'https://feeds.example.com/',
    'https://feeds.example/pricing',
    'https://example.com/go/feeds.example.com/news',
  ]

  it.each(feedHosts)('should discover %s', (href) => {
    const value = `<a href="${href}">Follow</a>`
    const expected = [href]

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should discover a feeds subdomain written without a scheme', () => {
    const value = '<a href="//feeds.example.com/news">Follow</a>'
    const expected = ['https://feeds.example.com/news']

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it.each(otherHosts)('should ignore %s', (href) => {
    const value = `<a href="${href}">Follow</a>`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })

  it('should ignore a feeds subdomain behind a long run of dots without hanging', () => {
    const value = `<a href="https://feeds.example.com?${'.a'.repeat(200_000)}">Follow</a>`
    const expected: Array<string> = []

    expect(discoverUrisFromHtml(value, defaultHtmlOptions)).toEqual(expected)
  })
})
