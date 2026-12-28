import { describe, expect, it } from 'bun:test'
import { resolveUrl } from 'trousse'
import type { DiscoverResult } from '../common/types.js'
import { createExtractFn } from '../exports/feeds.js'
import { defaultExtractFn, isEmptyFeed } from './extractors.js'
import type { FeedResult } from './types.js'

const emptyFeeds: Array<string> = [
  '<rss version="2.0"><channel><title/><link/></channel></rss>',
  '<?xml version="1.0"?>\n<!-- Example CMS -->\n<rss version="2.0"><channel></channel></rss>',
  '<feed xmlns="http://www.w3.org/2005/Atom"></feed>',
  '<rss version="2.0"><channel><title><![CDATA[]]></title></channel></rss>',
]

describe('isEmptyFeed', () => {
  it.each(emptyFeeds)('should return true for %s', (value) => {
    expect(isEmptyFeed({ url: 'https://example.com/feed', content: value })).toBe(true)
  })

  it('should return false for a feed with a title', () => {
    const value = '<rss version="2.0"><channel><title>Example blog</title></channel></rss>'

    expect(isEmptyFeed({ url: 'https://example.com/feed', content: value })).toBe(false)
  })

  it('should return false for a feed with a title in CDATA', () => {
    const value =
      '<rss version="2.0"><channel><title><![CDATA[Example blog]]></title></channel></rss>'

    expect(isEmptyFeed({ url: 'https://example.com/feed', content: value })).toBe(false)
  })

  it('should return false for an RDF vocabulary', () => {
    const value = `
      <rdf:RDF
        xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
        xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#"
      >
        <rdfs:Class rdf:about="https://example.com/ns#License" />
      </rdf:RDF>
    `

    expect(isEmptyFeed({ url: 'https://example.com/schema.rdf', content: value })).toBe(false)
  })

  it('should return false for a feed cut off after an item', () => {
    const value = `
      <rss version="2.0">
        <channel>
          <title>Example blog</title>
          <item><title>First post</title></item>
          <item><title>Second
    `

    expect(isEmptyFeed({ url: 'https://example.com/feed', content: value })).toBe(false)
  })

  it('should return false for an HTML page with trackback RDF in a comment', () => {
    const value = `
      <!DOCTYPE html>
      <html>
        <body>
          <!--
          <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
            <rdf:Description rdf:about="https://example.com/post" />
          </rdf:RDF>
          -->
        </body>
      </html>
    `

    expect(isEmptyFeed({ url: 'https://example.com/post', content: value })).toBe(false)
  })

  it('should return false for a page that opens with a long run of comments', () => {
    const value = `${'<!-- -->\n'.repeat(100_000)}<html></html>`

    expect(isEmptyFeed({ url: 'https://example.com/', content: value })).toBe(false)
  })
})

describe('createExtractFn', () => {
  it('should resolve the site link through the given resolveUrlFn', async () => {
    const value = `
      <rss version="2.0">
        <channel>
          <title>Test</title>
          <link>/blog</link>
        </channel>
      </rss>
    `
    const extractFn = createExtractFn((url, baseUrl) => {
      return resolveUrl(url, baseUrl?.replace('https://example.com/', 'https://proxy.example.org/'))
    })
    const result = await extractFn({
      content: value,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      siteUrl: 'https://proxy.example.org/blog',
    }

    expect(result).toEqual(expected)
  })

  it('should repair the site link before the given resolveUrlFn', async () => {
    const value = '<rss version="2.0"><channel><link>http//example.org/</link></channel></rss>'
    const extractFn = createExtractFn(resolveUrl)
    const result = await extractFn({ content: value, url: 'https://example.com/feed.xml' })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      siteUrl: 'http://example.org/',
    }

    expect(result).toEqual(expected)
  })

  it('should repair the site link with the given repairUrlFn', async () => {
    const value = '<rss version="2.0"><channel><link>http//example.org/</link></channel></rss>'
    const extractFn = createExtractFn(resolveUrl, (url) => url)
    const result = await extractFn({ content: value, url: 'https://example.com/feed.xml' })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      siteUrl: 'https://example.com/http//example.org/',
    }

    expect(result).toEqual(expected)
  })

  it('should return a feed without a site url when the given resolveUrlFn throws', async () => {
    const value = '<rss version="2.0"><channel><link>/blog</link></channel></rss>'
    const extractFn = createExtractFn(() => {
      throw new Error('Resolve URL error')
    })
    const result = await extractFn({ content: value, url: 'https://example.com/feed.xml' })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
    }

    expect(result).toEqual(expected)
  })
})

describe('defaultExtractFn', () => {
  it('should return isValid: false when content is empty', async () => {
    const result = await defaultExtractFn({
      content: '',
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should return isValid: false when content looks like HTML', async () => {
    const html = '<!DOCTYPE html><html><head><title>Test</title></head></html>'
    const result = await defaultExtractFn({
      content: html,
      headers: new Headers(),
      url: 'https://example.com/index.html',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/index.html',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should detect RSS format from <rss> tag', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({
      content: rss,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should detect Atom format from <feed> tag', async () => {
    const atom = `
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Test</title>
        <link rel="alternate" href="https://example.com"/>
        <subtitle>Test feed</subtitle>
      </feed>
    `
    const result = await defaultExtractFn({
      content: atom,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'atom',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should detect RDF format from <rdf> tag', async () => {
    const rdf = `
      <rdf:RDF
        xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
        xmlns="http://purl.org/rss/1.0/">
        <channel>
          <title>Test</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rdf:RDF>
    `
    const result = await defaultExtractFn({
      content: rdf,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rdf',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should detect JSON Feed format from "version" field', async () => {
    const json = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Test',
      home_page_url: 'https://example.com',
      description: 'Test feed',
      items: [],
    })
    const result = await defaultExtractFn({
      content: json,
      headers: new Headers(),
      url: 'https://example.com/feed.json',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.json',
      isValid: true,
      format: 'json',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should return isValid: false when no feed markers found', async () => {
    const content = '<data><item>Test</item></data>'
    const result = await defaultExtractFn({
      content,
      headers: new Headers(),
      url: 'https://example.com/data.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/data.xml',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should handle case-insensitive content matching', async () => {
    const rss = `
      <RSS version="2.0">
        <channel>
          <title>Test</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </RSS>
    `
    const result = await defaultExtractFn({
      content: rss,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should prioritize HTML rejection over feed detection', async () => {
    const mixed = '<html><body><rss>Not a real feed</rss></body></html>'
    const result = await defaultExtractFn({
      content: mixed,
      headers: new Headers(),
      url: 'https://example.com/page.html',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/page.html',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should handle very large content', async () => {
    const largeDescription = 'a'.repeat(1000000)
    const largeRss = `
      <rss version="2.0">
        <channel>
          <title>Test</title>
          <link>https://example.com</link>
          <description>${largeDescription}</description>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({
      content: largeRss,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: largeDescription,
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should handle content with only whitespace', async () => {
    const result = await defaultExtractFn({
      content: '   \n\t  ',
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should handle content with BOM characters', async () => {
    const rss = `\uFEFF

      <rss version="2.0">
        <channel>
          <title>Test</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({
      content: rss,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should return isValid: false for malformed XML content', async () => {
    const malformed = '<rss><channel><item><unclosed>'
    const result = await defaultExtractFn({
      content: malformed,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should include URL in result', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test</title>
          <link>https://example.com</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({
      content: rss,
      headers: new Headers(),
      url: 'https://redirect.example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://redirect.example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com',
    }

    expect(result).toEqual(expected)
  })

  it('should not use headers for detection', async () => {
    const headers = new Headers()
    headers.set('content-type', 'application/rss+xml')

    const result = await defaultExtractFn({
      content: '<html>Not a feed</html>',
      headers,
      url: 'https://example.com/page.html',
    })

    // Should detect as HTML, not RSS (ignoring headers).
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/page.html',
      isValid: false,
    }

    expect(result).toEqual(expected)
  })

  it('should return siteUrl undefined for Atom without alternate link', async () => {
    const atom = `
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Test</title>
        <subtitle>Test feed</subtitle>
      </feed>
    `
    const result = await defaultExtractFn({
      content: atom,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'atom',
      title: 'Test',
      description: 'Test feed',
      siteUrl: undefined,
    }

    expect(result).toEqual(expected)
  })

  it('should return siteUrl undefined for RSS without link element', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test</title>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({
      content: rss,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: 'Test feed',
      siteUrl: undefined,
    }

    expect(result).toEqual(expected)
  })

  it('should return siteUrl undefined for JSON Feed without home_page_url', async () => {
    const json = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Test',
      description: 'Test feed',
      items: [],
    })
    const result = await defaultExtractFn({
      content: json,
      headers: new Headers(),
      url: 'https://example.com/feed.json',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.json',
      isValid: true,
      format: 'json',
      title: 'Test',
      description: 'Test feed',
      siteUrl: undefined,
    }

    expect(result).toEqual(expected)
  })

  it('should resolve relative siteUrl from RSS feed against feed URL', async () => {
    const rss = `
      <rss version="2.0">
        <channel>
          <title>Test</title>
          <link>/log/</link>
          <description>Test feed</description>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({
      content: rss,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com/log/',
    }

    expect(result).toEqual(expected)
  })

  it('should resolve relative siteUrl from RSS feed against its xml:base', async () => {
    const value = `
      <rss version="2.0" xml:base="https://example.org/blog/">
        <channel>
          <title>Test</title>
          <link>home</link>
        </channel>
      </rss>
    `
    const result = await defaultExtractFn({ content: value, url: 'https://example.com/feed.xml' })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'rss',
      title: 'Test',
      siteUrl: 'https://example.org/blog/home',
    }

    expect(result).toEqual(expected)
  })

  it('should resolve relative siteUrl from Atom feed against feed URL', async () => {
    const atom = `
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Test</title>
        <link rel="alternate" href="/blog"/>
        <subtitle>Test feed</subtitle>
      </feed>
    `
    const result = await defaultExtractFn({
      content: atom,
      headers: new Headers(),
      url: 'https://example.com/feed.xml',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.xml',
      isValid: true,
      format: 'atom',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com/blog',
    }

    expect(result).toEqual(expected)
  })

  it('should resolve relative siteUrl from JSON Feed against feed URL', async () => {
    const json = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Test',
      home_page_url: '/site/',
      description: 'Test feed',
      items: [],
    })
    const result = await defaultExtractFn({
      content: json,
      headers: new Headers(),
      url: 'https://example.com/feed.json',
    })
    const expected: DiscoverResult<FeedResult> = {
      url: 'https://example.com/feed.json',
      isValid: true,
      format: 'json',
      title: 'Test',
      description: 'Test feed',
      siteUrl: 'https://example.com/site/',
    }

    expect(result).toEqual(expected)
  })
})
