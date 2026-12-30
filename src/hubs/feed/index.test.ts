import { describe, expect, it } from 'bun:test'
import { composeDiscoverHooks } from '../../common/discover/defaults.js'
import type { ResolveUrlFn } from '../../common/types.js'
import { discoverHubsFromFeed } from './index.js'

describe('discoverHubsFromFeed', () => {
  const resolveUrlFn = composeDiscoverHooks({}).resolveUrl

  it('should discover hub and self from Atom feed', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="https://hub.example.com/" rel="hub"/>
        <link href="https://example.com/feed.xml" rel="self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should discover hub and self written as IANA relation IRIs', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="https://hub.example.com/" rel="http://www.iana.org/assignments/relation/hub"/>
        <link href="https://example.com/feed.xml" rel="http://www.iana.org/assignments/relation/self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.org/feed',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should discover hub and self in another case', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="https://hub.example.com/" rel="Hub"/>
        <link href="https://example.com/feed.xml" rel="SELF"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.org/feed',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should take the first self link that resolves as the topic', () => {
    const content = `
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Test</title>
        <link href="https://hub.example.com/" rel="hub"/>
        <link href="mailto:author@example.com" rel="self"/>
        <link href="https://example.com/feed.xml" rel="self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' }]

    expect(value).toEqual(expected)
  })

  it('should use baseUrl as topic when Atom self link is missing', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="https://hub.example.com/" rel="hub"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should return multiple hubs from Atom feed', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="https://hub1.example.com/" rel="hub"/>
        <link href="https://hub2.example.com/" rel="hub"/>
        <link href="https://example.com/feed.xml" rel="self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub1.example.com/',
        topic: 'https://example.com/feed.xml',
      },
      {
        hub: 'https://hub2.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should return empty array when Atom feed has no hub link', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="https://example.com/feed.xml" rel="self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should discover hub from RSS feed with atom namespace', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
        <channel>
          <title>Example Feed</title>
          <atom:link href="https://hub.example.com/" rel="hub"/>
          <atom:link href="https://example.com/feed.xml" rel="self"/>
        </channel>
      </rss>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should return empty array when RSS feed has no atom:link hub', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <rss version="2.0">
        <channel>
          <title>Example Feed</title>
          <link>https://example.com/</link>
        </channel>
      </rss>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should discover hubs from JSON Feed', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
      feed_url: 'https://example.com/feed.json',
      hubs: [{ type: 'WebSub', url: 'https://hub.example.com/' }],
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.json',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should use baseUrl as topic when JSON Feed feed_url is missing', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
      hubs: [{ type: 'WebSub', url: 'https://hub.example.com/' }],
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.json',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should return multiple hubs from JSON Feed', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
      feed_url: 'https://example.com/feed.json',
      hubs: [
        { type: 'WebSub', url: 'https://hub1.example.com/' },
        { type: 'WebSub', url: 'https://hub2.example.com/' },
      ],
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub1.example.com/',
        topic: 'https://example.com/feed.json',
      },
      {
        hub: 'https://hub2.example.com/',
        topic: 'https://example.com/feed.json',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should return empty array when JSON Feed has no hubs', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should return empty array for invalid content', () => {
    const value = discoverHubsFromFeed('not a feed', {
      baseUrl: 'https://example.com/',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should return empty array for empty content', () => {
    const value = discoverHubsFromFeed('', { baseUrl: 'https://example.com/', resolveUrlFn })

    expect(value).toHaveLength(0)
  })

  it('should return empty array when Atom hub link has no href', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link rel="hub"/>
        <link href="https://example.com/feed.xml" rel="self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should return empty array when JSON Feed has explicit empty hubs array', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
      hubs: [],
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should skip JSON Feed hub entry without url field', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
      hubs: [{ type: 'WebSub' }],
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should resolve relative hub and self links in Atom feed', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="/hub" rel="hub"/>
        <link href="/feed.xml" rel="self"/>
      </feed>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://example.com/hub',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should resolve relative hub URL and feed_url in JSON Feed', () => {
    const content = JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'Example Feed',
      feed_url: '/feed.json',
      hubs: [{ type: 'WebSub', url: '/hub' }],
    })
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.json',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://example.com/hub',
        topic: 'https://example.com/feed.json',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should apply custom resolveUrlFn to hub and topic URLs', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="/hub" rel="hub"/>
        <link href="/feed.xml" rel="self"/>
      </feed>
    `
    const customResolveUrlFn: ResolveUrlFn = (url) => {
      return `https://custom.example.com${url}`
    }
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn: customResolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://custom.example.com/hub',
        topic: 'https://custom.example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should drop the hub when resolveUrlFn returns undefined', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <title>Example Feed</title>
        <link href="/hub" rel="hub"/>
        <link href="/feed.xml" rel="self"/>
      </feed>
    `
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn: resolveNothingFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should use baseUrl as topic when RSS feed has hub but no self link', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
        <channel>
          <title>Example Feed</title>
          <atom:link href="https://hub.example.com/" rel="hub"/>
        </channel>
      </rss>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should discover hub from RDF feed with atom namespace links', () => {
    const content = `
      <?xml version="1.0" encoding="utf-8"?>
      <rdf:RDF
        xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
        xmlns="http://purl.org/rss/1.0/"
        xmlns:atom="http://www.w3.org/2005/Atom"
      >
        <channel rdf:about="https://example.com/">
          <title>Example Feed</title>
          <link>https://example.com/</link>
          <description>Example description</description>
          <atom:link href="https://hub.example.com/" rel="hub"/>
          <atom:link href="https://example.com/feed.rdf" rel="self"/>
        </channel>
      </rdf:RDF>
    `
    const value = discoverHubsFromFeed(content, {
      baseUrl: 'https://example.com/rdf.xml',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.rdf',
      },
    ]

    expect(value).toEqual(expected)
  })
})
