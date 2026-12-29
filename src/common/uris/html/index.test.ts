import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import { discoverUrisFromHtml } from './index.js'
import type { HtmlMethodOptions } from './types.js'

const linkMimeTypes = [
  'application/json',
  'application/rdf+xml',
  'application/rss+xml',
  'application/atom+xml',
  'application/xml',
  'text/rdf+xml',
  'text/rss+xml',
  'text/atom+xml',
  'text/xml',
]

const anchorUris = [
  '/feed',
  '/rss',
  '/atom',
  '/rss.xml',
  '/atom.xml',
  '/feed.xml',
  '/feed.rss',
  '/feed.atom',
  '/feed.rss.xml',
  '/feed.atom.xml',
  '/index.xml',
  '/index.rss',
  '/index.atom',
  '/index.rss.xml',
  '/index.atom.xml',
  '/?format=rss',
  '/?format=atom',
  '/?rss=1',
  '/?atom=1',
  '/?feed=rss',
  '/?feed=rss2',
  '/?feed=atom',
  '/.rss',
  '/f.json',
  '/f.rss',
  '/feed.json',
  '/json',
  '/.feed',
  '/comments/feed',
]

const anchorIgnoredUris = ['wp-json/oembed/', 'wp-json/wp/']

const anchorLabels = ['rss', 'feed', 'atom', 'subscribe', 'syndicate', 'json feed']

const anchorPathSegments = [/\/rss\//, /\/atom\//, /\/feed\//]

const anchorAttributes = ['aria-label', 'title', 'data-framer-name']

const nonHttpLinks = [
  'javascript:void(0)',
  'mailto:feed@example.com',
  'tel:+1234567890',
  'data:text/plain,feed',
]

const defaultOptions: HtmlMethodOptions = {
  linkSelectors: [{ rel: 'alternate', types: linkMimeTypes }, { rel: 'feed' }],
  anchorUris,
  anchorPathSegments,
  anchorIgnoredUris,
  anchorLabels,
  anchorAttributes,
}

describe('discoverUrisFromHtml', () => {
  describe('link elements with rel="alternate"', () => {
    it('should find RSS feed link', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find Atom feed link', () => {
      const value = '<link rel="alternate" type="application/atom+xml" href="/atom.xml">'
      const expected = ['/atom.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find JSON feed link', () => {
      const value = '<link rel="alternate" type="application/json" href="/feed.json">'
      const expected = ['/feed.json']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find multiple link elements', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/rss.xml">
        <link rel="alternate" type="application/atom+xml" href="/atom.xml">
      `
      const expected = ['/rss.xml', '/atom.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore link without rel="alternate"', () => {
      const value = '<link type="application/rss+xml" href="/feed.xml">'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore link without feed type', () => {
      const value = '<link rel="alternate" type="text/html" href="/page.html">'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle MIME type with charset parameter', () => {
      const value =
        '<link rel="alternate" type="application/rss+xml; charset=utf-8" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle MIME type with multiple parameters', () => {
      const value =
        '<link rel="alternate" type="application/atom+xml; charset=utf-8; boundary=test" href="/atom.xml">'
      const expected = ['/atom.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  // HTML allows rel="feed" with no type, and an hAtom page is its own feed, served as text/html.
  describe('link elements with rel="feed" (HTML5)', () => {
    it('should find feed link without MIME type', () => {
      const value = '<link rel="feed" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find feed link with RSS MIME type', () => {
      const value = '<link rel="feed" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find feed link with hAtom (text/html) MIME type', () => {
      const value = '<link rel="feed" type="text/html" href="/hatom.html">'
      const expected = ['/hatom.html']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find feed link with text/html MIME type when rel contains feed', () => {
      const value = '<link rel="alternate feed" type="text/html" href="/hatom.html">'
      const expected = ['/hatom.html']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find feed alternate link', () => {
      const value = '<link rel="alternate" type="application/atom+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed case rel="Feed Alternate"', () => {
      const value = '<link rel="Feed Alternate" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find link with compound rel containing alternate and feed', () => {
      const value = '<link rel="alternate feed" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find link with compound rel feed alternate (reversed order)', () => {
      const value = '<link rel="feed alternate" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore alternate stylesheet', () => {
      const value = '<link rel="alternate stylesheet" href="/feed.xml">'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it.todo('should ignore feed stylesheet', () => {
      // '<link rel="feed stylesheet" href="/feed.xml">' is currently treated as a feed link because
      // any rel containing "feed" matches.
      // Rejecting it is intentionally unsupported for now: filtering out "stylesheet" risks also
      // rejecting valid compound values like "feed home" or "feed alternate", and the combination
      // is rare in the wild.
      // Expected once supported: this markup yields an empty array.
    })

    it('should find multiple feed links with different MIME types', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/feed1.xml">
        <link rel="alternate" type="application/atom+xml" href="/feed2.xml">
        <link rel="alternate" type="application/json" href="/feed3.json">
      `
      const expected = ['/feed1.xml', '/feed2.xml', '/feed3.json']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle self-closing link tags', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="/feed.xml" />'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('anchor elements by href suffix', () => {
    it('should find anchor with /feed URI', () => {
      const value = '<a href="/feed">RSS Feed</a>'
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with /rss.xml URI', () => {
      const value = '<a href="/rss.xml">RSS</a>'
      const expected = ['/rss.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with /atom.xml URI', () => {
      const value = '<a href="/atom.xml">Atom</a>'
      const expected = ['/atom.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with /.rss URI (Reddit-style)', () => {
      const value = '<a href="/.rss">Reddit RSS</a>'
      const expected = ['/.rss']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with query parameter feed', () => {
      const value = '<a href="/?feed=rss">WordPress RSS</a>'
      const expected = ['/?feed=rss']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should match anchor by href suffix', () => {
      const value = '<a href="/blog/feed">Blog Feed</a>'
      const expected = ['/blog/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match anchor by suffix if URI not at end', () => {
      const value = '<a href="/feed/comments">Comments</a>'
      const expected: Array<string> = []

      // Uses string-only anchorUris and no path segments to test pure suffix matching behavior.
      const result = discoverUrisFromHtml(value, {
        ...defaultOptions,
        anchorUris,
        anchorPathSegments: [],
      })

      expect(result).toEqual(expected)
    })

    it('should ignore wp-json/oembed/ URI', () => {
      const value = '<a href="/wp-json/oembed/1.0/embed">Embed</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore wp-json/wp/ URI', () => {
      const value = '<a href="/wp-json/wp/v2/posts">Posts</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('anchor elements by href path segment', () => {
    it('should find anchor with /rss/ in path', () => {
      const value = '<a href="/rss/now.xml"><svg></svg></a>'
      const expected = ['/rss/now.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with /atom/ in path', () => {
      const value = '<a href="/atom/entries.xml">Link</a>'
      const expected = ['/atom/entries.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with /feed/ in path', () => {
      const value = '<a href="/feed/podcast.xml">Link</a>'
      const expected = ['/feed/podcast.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match without full path segment', () => {
      const value = '<a href="/my-rss-page">Link</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle case-insensitive path segments', () => {
      const value = '<a href="/RSS/now.xml"><svg></svg></a>'
      const expected = ['/RSS/now.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should deduplicate with suffix matching', () => {
      const value = '<a href="/blog/feed/">Feed</a>'
      const expected = ['/blog/feed/']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match a feed path segment that only appears in the query string', () => {
      const value =
        '<a href="https://www.example.com/Default.aspx?add=https://site.example/rss/section">x</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('anchor elements by text content', () => {
    it('should find anchor with "feed" text', () => {
      const value = '<a href="/custom-url">Subscribe to our feed</a>'
      const expected = ['/custom-url']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with "Atom" text', () => {
      const value = '<a href="/articles.xml">Atom Feed</a>'
      const expected = ['/articles.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with "syndicate" text', () => {
      const value = '<a href="/content.xml">Syndicate this content</a>'
      const expected = ['/content.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle case-insensitive matching', () => {
      const value = '<a href="/news.xml">RSS NEWS</a>'
      const expected = ['/news.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find anchor with partial text match', () => {
      const value = '<a href="/blog.xml">Check out our RSS feeds here</a>'
      const expected = ['/blog.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match anchor without feed-related text', () => {
      const value = '<a href="/about">About Us</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle anchor with nested elements', () => {
      const value = '<a href="/feed.xml"><span>RSS</span> <strong>Feed</strong></a>'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match a label inside a style element of the anchor', () => {
      const value = `
        <a href="/blogs/post">
          <svg><style>.feed-blog-icon_svg__afcls-1{fill:#72166a}</style></svg>
          Post title
        </a>
      `
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match a label inside a script element of the anchor', () => {
      const value = `
        <a href="/cart">
          <script>window.cartFeed = []</script>
          Cart
        </a>
      `
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match an image-only anchor by text after it', () => {
      const value = `
        <a href="//example.com/"><img src="logo.svg"></a>
        <style>.invalid-feedback { display: block; }</style>
        <a role="button">Menu</a>
      `
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should match a text anchor by its own href, not an image-only anchor before it', () => {
      const value = `
        <a href="//example.com/"><img src="logo.svg"></a>
        <a role="button">Subscribe</a>
        <a href="/articles.xml">RSS</a>
      `
      const expected = ['/articles.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('anchor elements by title and aria-label', () => {
    it('should find icon-only anchor with feed label in title', () => {
      const value = '<a href="/blog/syndication" title="RSS feed"><svg></svg></a>'
      const expected = ['/blog/syndication']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should find icon-only anchor with feed label in aria-label', () => {
      const value = '<a href="/blog/syndication" aria-label="Subscribe via RSS"><svg></svg></a>'
      const expected = ['/blog/syndication']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match anchor when title and aria-label lack feed labels', () => {
      const value = '<a href="/about" title="About us" aria-label="Home"><svg></svg></a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore feed label in title when href is an ignored URI', () => {
      const value = '<a href="/wp-json/wp/v2/posts" title="RSS feed"><svg></svg></a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('anchor elements by descendant attribute label', () => {
    it('should find a Framer icon-only feed link via a descendant data-framer-name', () => {
      // Framer wraps the feed link around an icon child whose layer name is the only feed signal.
      // The anchor itself has no text, title, or aria-label.
      const value =
        '<a href="https://provider.example/fd/abc123.xml" target="_blank" rel="noopener"><div data-framer-component-type="SVG" data-framer-name="RSS Icon" aria-hidden="true"></div></a>'
      const expected = ['https://provider.example/fd/abc123.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match an icon-only anchor by an attribute label after it', () => {
      const value = `
        <a aria-label="Link to leasing page" href="/mn/leasing"><svg><path></path></svg></a>
        <button aria-label="Button for feedback modal"><svg><path></path></svg></button>
      `
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not match when the descendant attribute lacks a feed label', () => {
      const value =
        '<a href="https://provider.example/fd/abc123.xml"><div data-framer-name="Search Icon"></div></a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should not scan descendant attributes when none are configured', () => {
      const value =
        '<a href="https://provider.example/fd/abc123.xml"><div data-framer-name="RSS Icon"></div></a>'
      const expected: Array<string> = []

      const result = discoverUrisFromHtml(value, { ...defaultOptions, anchorAttributes: undefined })

      expect(result).toEqual(expected)
    })
  })

  describe('<base href> resolution', () => {
    const withBase = {
      ...defaultOptions,
      baseUrl: 'https://example.com/page',
    }

    it('should resolve relative anchor hrefs against an absolute <base href>', () => {
      const value = '<base href="https://example.com/sub/"><a href="feed.xml">RSS</a>'
      const expected = ['https://example.com/sub/feed.xml']

      expect(discoverUrisFromHtml(value, withBase)).toEqual(expected)
    })

    it('should resolve relative link hrefs against a relative <base href> and the page URL', () => {
      const value =
        '<base href="/blog/"><link rel="alternate" type="application/rss+xml" href="rss">'
      const expected = ['https://example.com/blog/rss']

      expect(discoverUrisFromHtml(value, withBase)).toEqual(expected)
    })

    it('should leave absolute discovered URLs unchanged under a <base href>', () => {
      const value =
        '<base href="https://example.com/sub/"><link rel="alternate" type="application/rss+xml" href="https://feeds.example.org/rss.xml">'
      const expected = ['https://feeds.example.org/rss.xml']

      expect(discoverUrisFromHtml(value, withBase)).toEqual(expected)
    })

    it('should resolve against the page URL under an empty <base href>', () => {
      const value = '<base href=""><a href="/feed.xml">RSS</a>'
      const expected = ['https://example.com/feed.xml']

      expect(discoverUrisFromHtml(value, withBase)).toEqual(expected)
    })

    it('should resolve links under a <base href> through resolveUrlFn', () => {
      const value = '<base href="/blog/"><a href="feed.php?type=rss&amp;amp;lang=en">RSS</a>'
      const options = {
        ...withBase,
        resolveUrlFn: (url: string, baseUrl?: string) => {
          return resolveUrl(url.replaceAll('&amp;', '&'), baseUrl)
        },
      }
      const expected = ['https://example.com/blog/feed.php?type=rss&lang=en']

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should drop a link resolveUrlFn refuses under an accepted <base href>', () => {
      const value = '<base href="/blog/"><a href="feed.xml">RSS</a>'
      const options = {
        ...withBase,
        resolveUrlFn: (url: string, baseUrl?: string) => {
          const resolved = resolveUrl(url, baseUrl)

          return resolved?.endsWith('/feed.xml') ? undefined : resolved
        },
      }

      expect(discoverUrisFromHtml(value, options)).toHaveLength(0)
    })

    it('should use the first <base href> when multiple are present', () => {
      const value =
        '<base href="https://a.example/x/"><base href="https://b.example/y/"><a href="feed.xml">RSS</a>'
      const expected = ['https://a.example/x/feed.xml']

      expect(discoverUrisFromHtml(value, withBase)).toEqual(expected)
    })

    it('should resolve against an absolute <base href> when no page URL is provided', () => {
      const value = '<base href="https://example.com/sub/"><a href="feed.xml">RSS</a>'
      const expected = ['https://example.com/sub/feed.xml']

      // defaultOptions has no baseUrl, so the base href is used directly.
      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should leave URLs unchanged when the base cannot be resolved', () => {
      const value = '<base href="/sub/"><a href="feed.xml">RSS</a>'
      const expected = ['feed.xml']

      // A relative base with an invalid page URL resolves to nothing usable.
      const result = discoverUrisFromHtml(value, { ...defaultOptions, baseUrl: 'not-a-valid-url' })

      expect(result).toEqual(expected)
    })
  })

  it('should drop a relative link when resolveUrlFn refuses the base url', () => {
    const value = `
      <a href="/feed">RSS</a>
      <a href="https://example.com/feed">RSS</a>
    `
    const expected = ['https://example.com/feed']
    const options: HtmlMethodOptions = {
      ...defaultOptions,
      baseUrl: 'https://refused.example.org/',
      resolveUrlFn: (url, baseUrl) => {
        const resolvedUrl = resolveUrl(url, baseUrl)

        return resolvedUrl?.includes('refused.') ? undefined : resolvedUrl
      },
    }

    expect(discoverUrisFromHtml(value, options)).toEqual(expected)
  })

  it('should read the links when resolveUrlFn throws on the base url', () => {
    const value = `
      <a href="/feed">RSS</a>
      <a href="https://example.com/feed">RSS</a>
    `
    const options: HtmlMethodOptions = {
      ...defaultOptions,
      baseUrl: 'not-a-url',
      resolveUrlFn: (url, baseUrl) => new URL(url, baseUrl).href,
    }
    const expected = ['/feed', 'https://example.com/feed']

    expect(discoverUrisFromHtml(value, options)).toEqual(expected)
  })

  it('should repair the base url before joining a relative link', () => {
    const value = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
    const options: HtmlMethodOptions = { ...defaultOptions, baseUrl: 'http//example.com/' }
    const expected = ['http://example.com/feed.xml']

    expect(discoverUrisFromHtml(value, options)).toEqual(expected)
  })

  describe('links read against the lists once repaired', () => {
    const repairedOptions: HtmlMethodOptions = {
      baseUrl: 'https://example.com/',
      linkSelectors: [],
      anchorUris: ['/feed'],
      anchorIgnoredUris: ['embed/'],
      anchorPathSegments: ['/rss/'],
      anchorLabels: [],
      repairUrlFn: (url) => url.replaceAll('%2F', '/'),
    }

    it('should skip an anchor whose repaired href holds an ignored pattern', () => {
      const value = '<a href="/embed%2Ffeed">Follow</a>'

      expect(discoverUrisFromHtml(value, repairedOptions)).toHaveLength(0)
    })

    it('should find an anchor whose repaired href holds a feed path segment', () => {
      const value = '<a href="/blog%2Frss%2Fnews">Follow</a>'
      const expected = ['https://example.com/blog/rss/news']

      expect(discoverUrisFromHtml(value, repairedOptions)).toEqual(expected)
    })
  })

  const feedRoots: Array<[string, string]> = [
    ['<rss xml:base="https://example.org/blog/">', '</rss>'],
    ['<rdf:RDF xml:base="https://example.org/blog/">', '</rdf:RDF>'],
  ]

  it.each(feedRoots)('should resolve a link against the base of the root %s', (open, close) => {
    const value = `${open}<link rel="feed" href="feed.xml"/>${close}`
    const options: HtmlMethodOptions = { ...defaultOptions, baseUrl: 'https://example.com/' }
    const expected = ['https://example.org/blog/feed.xml']

    expect(discoverUrisFromHtml(value, options)).toEqual(expected)
  })

  describe('no base url', () => {
    it.each(nonHttpLinks)('should drop a %s link matched by text', (href) => {
      const value = `<a href="${href}">RSS Feed</a>`

      expect(discoverUrisFromHtml(value, defaultOptions)).toHaveLength(0)
    })

    it('should repair an absolute link through the url hooks', () => {
      const value =
        '<link rel="alternate" type="application/rss+xml" href="htps://example.com/feed">'
      const expected = ['https://example.com/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    const repairableLinks: Array<[string, string]> = [
      ['http//example.org/feed', 'http://example.org/feed'],
      ['//example.org/feed', 'https://example.org/feed'],
    ]

    it.each(repairableLinks)('should repair %s, absolute only after the repair', (href, link) => {
      const value = `<link rel="alternate" type="application/rss+xml" href="${href}">`

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual([link])
    })

    const relativeLinks = ['/feed', 'feed.xml', 'example.org/feed']

    it.each(relativeLinks)('should return %s as written', (href) => {
      const value = `<link rel="alternate" type="application/rss+xml" href="${href}">`

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual([href])
    })

    it('should drop a link resolveUrlFn refuses once it is repaired', () => {
      const value = '<a href="http//example.com/feed.xml">RSS</a>'
      const options: HtmlMethodOptions = { ...defaultOptions, resolveUrlFn: () => {} }

      expect(discoverUrisFromHtml(value, options)).toHaveLength(0)
    })

    it('should repair a link before a resolveUrlFn that repairs nothing', () => {
      const value = '<a href="http//example.org/feed.xml">RSS</a>'
      const options = {
        ...defaultOptions,
        baseUrl: 'https://example.com/',
        resolveUrlFn: resolveUrl,
      }
      const expected = ['http://example.org/feed.xml']

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should drop an absolute link resolveUrlFn refuses', () => {
      const value = '<a href="https://example.com/feed.xml">RSS</a>'
      const options: HtmlMethodOptions = {
        ...defaultOptions,
        resolveUrlFn: () => {},
      }

      expect(discoverUrisFromHtml(value, options)).toHaveLength(0)
    })
  })

  describe('combined scenarios', () => {
    it('should find both link and anchor elements', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/rss.xml">
        <a href="/feed">Feed</a>
        <a href="/custom">Subscribe via RSS</a>
      `
      const expected = ['/rss.xml', '/feed', '/custom']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should deduplicate identical URLs', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/feed.xml">
        <a href="/feed.xml">RSS</a>
      `
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should deduplicate two spellings that resolve to one URL', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/feed.xml">
        <a href="https://example.com/feed.xml">RSS</a>
      `
      const options: HtmlMethodOptions = {
        ...defaultOptions,
        baseUrl: 'https://example.com/page',
      }
      const expected = ['https://example.com/feed.xml']

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should deduplicate URI discovered via all three methods', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/feed">
        <a href="/feed">Subscribe</a>
        <a href="/feed">RSS Feed</a>
      `
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should deduplicate mixed discovery methods', () => {
      const value = `
        <link rel="alternate" type="application/rss+xml" href="/rss.xml">
        <a href="/rss.xml">Link</a>
        <a href="/custom">RSS</a>
        <link rel="feed" href="/custom">
      `
      const expected = ['/rss.xml', '/custom']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle complex HTML document', () => {
      const value = `
        <!DOCTYPE html>
        <html>
          <head>
            <link rel="alternate" type="application/rss+xml" href="/feed.xml">
          </head>
          <body>
            <a href="/rss.xml">RSS</a>
            <a href="/custom">Subscribe to our feed</a>
          </body>
        </html>
      `
      const expected = ['/feed.xml', '/rss.xml', '/custom']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('custom options', () => {
    it('should use custom anchorUris', () => {
      const value = '<a href="/custom-feed">Feed</a>'
      const expected = ['/custom-feed']
      const options = {
        ...defaultOptions,
        anchorUris: ['/custom-feed'],
      }

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should use custom RegExp anchorUris', () => {
      const value = '<a href="/podcast/episodes.xml">Link</a>'
      const expected = ['/podcast/episodes.xml']
      const options = {
        ...defaultOptions,
        // biome-ignore lint/performance/useTopLevelRegex: Test-specific pattern.
        anchorUris: [/\/podcast\//],
      }

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should use custom anchorLabels', () => {
      const value = '<a href="/news.xml">Get Updates</a>'
      const expected = ['/news.xml']
      const options = {
        ...defaultOptions,
        anchorLabels: ['updates'],
      }

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should use custom anchorIgnoredUris', () => {
      const value = '<a href="/custom-ignore/feed">Feed</a>'
      const expected: Array<string> = []
      const options = {
        ...defaultOptions,
        anchorIgnoredUris: ['custom-ignore'],
      }

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should drop a link resolveUrlFn leaves relative', () => {
      const value = '<a href="/feed.xml">RSS</a>'
      const options: HtmlMethodOptions = {
        ...defaultOptions,
        baseUrl: 'https://example.com/page',
        resolveUrlFn: (url) => url,
      }

      expect(discoverUrisFromHtml(value, options)).toHaveLength(0)
    })
  })

  describe('edge cases', () => {
    it('should handle empty HTML', () => {
      const value = ''
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle HTML with no feeds', () => {
      const value = '<html><body><p>No feeds here</p></body></html>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle absolute URLs', () => {
      const value =
        '<link rel="alternate" type="application/rss+xml" href="https://example.com/feed.xml">'
      const expected = ['https://example.com/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle protocol-relative URLs', () => {
      const value =
        '<link rel="alternate" type="application/rss+xml" href="//feeds.example.com/rss.xml">'
      const expected = ['https://feeds.example.com/rss.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore link without href attribute', () => {
      const value = '<link rel="alternate" type="application/rss+xml">'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore link with empty href attribute', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="">'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore anchor without href attribute', () => {
      const value = '<a>RSS Feed</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore anchor with empty href attribute', () => {
      const value = '<a href="">RSS Feed</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle HTML entities in href', () => {
      const value = '<a href="/feed?foo=1&amp;bar=2">RSS</a>'
      const expected = ['/feed?foo=1&bar=2']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle unicode characters in URIs', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="/フィード.xml">'
      const expected = ['/フィード.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle unicode characters in anchor href', () => {
      const value = '<a href="/مدونة/feed">RSS</a>'
      const expected = ['/مدونة/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle very large HTML document', () => {
      const feedLink = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const fillerContent = '<p>filler content</p>'.repeat(10000)
      const value = `${feedLink}${fillerContent}`
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle document with many potential feed elements', () => {
      const links = Array.from({ length: 100 }, (_, i) => `<a href="/page${i}">Page ${i}</a>`).join(
        '\n',
      )
      const actualFeed = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">'
      const value = `${actualFeed}${links}`
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  // The HTML method returns hrefs as written, and URL resolution filters them later.
  describe('unsupported edge cases', () => {
    it('should return hash-only href when matched by text', () => {
      const value = '<a href="#">RSS Feed</a>'
      const expected = ['#']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should return href matched by suffix even with whitespace-only text', () => {
      const value = '<a href="/feed">   </a>'
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('case-sensitivity (leniency)', () => {
    it('should handle uppercase rel="ALTERNATE"', () => {
      const value = '<link rel="ALTERNATE" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed case rel="Alternate"', () => {
      const value = '<link rel="Alternate" type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle uppercase content type', () => {
      const value = '<link rel="alternate" type="APPLICATION/RSS+XML" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed case content type', () => {
      const value = '<link rel="alternate" type="Application/Atom+Xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle uppercase anchor href /FEED (by href only)', () => {
      const value = '<a href="/FEED">Link</a>'
      const expected = ['/FEED']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed case anchor href /Feed (by href only)', () => {
      const value = '<a href="/Feed">Link</a>'
      const expected = ['/Feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle uppercase anchor href /RSS.XML (by href only)', () => {
      const value = '<a href="/RSS.XML">Link</a>'
      const expected = ['/RSS.XML']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed case anchor href /Atom.Xml (by href only)', () => {
      const value = '<a href="/Atom.Xml">Link</a>'
      const expected = ['/Atom.Xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle uppercase query param /?FEED=RSS (by href only)', () => {
      const value = '<a href="/?FEED=RSS">Link</a>'
      const expected = ['/?FEED=RSS']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore mixed case wp-json/oembed URI with feed suffix', () => {
      const value = '<a href="/WP-JSON/OEMBED/feed">Link</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should ignore mixed case Wp-Json/Wp URI with feed suffix', () => {
      const value = '<a href="/Wp-Json/Wp/feed">Link</a>'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle uppercase anchor text "RSS"', () => {
      const value = '<a href="/my-feed">RSS</a>'
      const expected = ['/my-feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle lowercase anchor text "rss"', () => {
      const value = '<a href="/my-feed">rss</a>'
      const expected = ['/my-feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed case anchor text "Subscribe"', () => {
      const value = '<a href="/updates">Subscribe</a>'
      const expected = ['/updates']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })

  describe('exotic edge cases', () => {
    it('should handle very long feed URLs', () => {
      const longUrl = `/feed/${'a'.repeat(1000)}.xml`
      const value = `<link rel="alternate" type="application/rss+xml" href="${longUrl}">`
      const expected = [longUrl]

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle URL-encoded characters in href', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="/feed%20rss.xml">'
      const expected = ['/feed%20rss.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle multiple spaces in attributes', () => {
      const value = '<link    rel="alternate"    type="application/rss+xml"    href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle tabs in attributes', () => {
      const value = '<link\trel="alternate"\ttype="application/rss+xml"\thref="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle newlines in attributes', () => {
      const value = '<link\nrel="alternate"\ntype="application/rss+xml"\nhref="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle anchor with title attribute', () => {
      const value = '<a href="/feed" title="Subscribe">RSS Feed</a>'
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle anchor with class attribute', () => {
      const value = '<a href="/custom" class="feed-link">RSS</a>'
      const expected = ['/custom']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle malformed HTML with unclosed tags', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="/feed.xml"><div>content'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle link elements in HTML comments', () => {
      const value =
        '<!-- <link rel="alternate" type="application/rss+xml" href="/commented.xml"> -->'
      const expected: Array<string> = []

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle mixed quote styles in attributes', () => {
      const value = '<link rel=\'alternate\' type="application/rss+xml" href="/feed.xml">'
      const expected = ['/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle attributes without quotes', () => {
      const value = '<a href=/feed>RSS</a>'
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle anchor with multiple nested elements', () => {
      const value = '<a href="/feed"><div><span>RSS</span><strong>Feed</strong></div></a>'
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle international domain names in href', () => {
      const value =
        '<link rel="alternate" type="application/rss+xml" href="https://例え.example.com/feed.xml">'
      const expected = ['https://例え.example.com/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle punycode domains in href', () => {
      const value =
        '<link rel="alternate" type="application/rss+xml" href="https://xn--r8jz45g.example.com/feed.xml">'
      const expected = ['https://xn--r8jz45g.example.com/feed.xml']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle feed URL with fragment identifier', () => {
      const value = '<link rel="alternate" type="application/rss+xml" href="/feed.xml#latest">'
      const expected = ['/feed.xml#latest']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should keep the query after an ampersand escaped twice in an anchor', () => {
      const value = '<a href="/?feed=rss2&amp;#038;cat=3">RSS</a>'
      const options: HtmlMethodOptions = { ...defaultOptions, baseUrl: 'https://example.com/' }
      const expected = ['https://example.com/?feed=rss2&cat=3']

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should keep the query after an ampersand escaped three times in an anchor', () => {
      const value = '<a href="/?feed=rss2&amp;amp;#038;cat=3">RSS</a>'
      const options: HtmlMethodOptions = { ...defaultOptions, baseUrl: 'https://example.com/' }
      const expected = ['https://example.com/?feed=rss2&cat=3']

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should drop the hash of an anchor matched by its text', () => {
      const value = '<a href="/syndication#top">RSS</a>'
      const options: HtmlMethodOptions = { ...defaultOptions, baseUrl: 'https://example.com/' }
      const expected = ['https://example.com/syndication']

      expect(discoverUrisFromHtml(value, options)).toEqual(expected)
    })

    it('should handle feed URL with complex query parameters', () => {
      const value = '<a href="/feed?category=tech&sort=date&limit=10">RSS</a>'
      const expected = ['/feed?category=tech&sort=date&limit=10']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle anchor with onclick attribute', () => {
      const value = '<a href="/feed" onclick="trackClick()">RSS</a>'
      const expected = ['/feed']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })

    it('should handle zero-width spaces in anchor text', () => {
      const value = '<a href="/custom">RSS\u200B</a>'
      const expected = ['/custom']

      expect(discoverUrisFromHtml(value, defaultOptions)).toEqual(expected)
    })
  })
})
