import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import {
  type ForumotionPage,
  forumotionHandler,
  getForumotionPage,
  isForumotionHtml,
} from './forumotion.js'

const userdataScript = `
  <script type="text/javascript">
    var _userdata = new Object();
    _userdata["session_logged_in"] = 0;
  </script>
`
const forumHtml = `
  <head>
    <link
      rel="canonical"
      href="https://alice.forumotion.com/f104-the-nexus"
    />
    <script type="application/ld+json">{"@context":"https:\\/\\/schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/","name":"Super Maker Forums"}},{"@type":"ListItem","position":2,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/f104-the-nexus","name":"The Nexus"}}]}</script>
    ${userdataScript}
  </head>
`
const missingForumHtml = `
  <head>
    <link
      rel="canonical"
      href="https://alice.forumotion.com/f99999-forum"
    />
    <script type="application/ld+json">{"@context":"https:\\/\\/schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/","name":"Super Maker Forums"}}]}</script>
    ${userdataScript}
  </head>
`
const topicHtml = `
  <head>
    <script type="application/ld+json">{"@context":"https:\\/\\/schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/","name":"Super Maker Forums"}},{"@type":"ListItem","position":2,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/f104-the-nexus","name":"The Nexus"}},{"@type":"ListItem","position":3,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/f119-events","name":"Events"}},{"@type":"ListItem","position":4,"item":{"@id":"https:\\/\\/alice.forumotion.com\\/t550-i-have-returned","name":"I have returned!!!!!"}}]}</script>
    <script type="application/ld+json">{"@context":"https:\\/\\/schema.org","@type":"DiscussionForumPosting","headline":"I have returned!!!!!"}</script>
    ${userdataScript}
  </head>
`
const otherHtml = `
  <head>
    <script>var _board = new Object();</script>
  </head>
`

describe('isForumotionHtml', () => {
  it('should return true for the userdata script', () => {
    expect(isForumotionHtml(forumHtml)).toBe(true)
  })

  it('should return false for other forum software', () => {
    expect(isForumotionHtml(otherHtml)).toBe(false)
  })
})

describe('getForumotionPage', () => {
  it('should return the forum the breadcrumb ends with', () => {
    const value = 'https://alice.forumotion.com/f104-the-nexus'
    const expected: ForumotionPage = { kind: 'forum', forumId: '104' }

    expect(getForumotionPage(value, forumHtml)).toEqual(expected)
  })

  it('should return the forum of a later page of a forum', () => {
    const value = 'https://alice.forumotion.com/f104p20-the-nexus'
    const content = forumHtml.replaceAll('f104-the-nexus', 'f104p20-the-nexus')
    const expected: ForumotionPage = { kind: 'forum', forumId: '104' }

    expect(getForumotionPage(value, content)).toEqual(expected)
  })

  it('should return the forum before the topic for a topic page', () => {
    const value = 'https://alice.forumotion.com/t550-i-have-returned'
    const expected: ForumotionPage = { kind: 'topic', forumId: '119' }

    expect(getForumotionPage(value, topicHtml)).toEqual(expected)
  })

  it('should return home for a forum id the breadcrumb does not name', () => {
    const value = 'https://alice.forumotion.com/f99999-zzqq'
    const expected: ForumotionPage = { kind: 'home' }

    expect(getForumotionPage(value, missingForumHtml)).toEqual(expected)
  })

  it('should return home for a forum id the breadcrumb names without a url', () => {
    const value = 'https://alice.forumotion.com/f99999-zzqq'
    const content = missingForumHtml.replace(
      '"name":"Super Maker Forums"}}]',
      '"name":"Super Maker Forums"}},{"@type":"ListItem","position":2,"name":"Zzqq"}]',
    )
    const expected: ForumotionPage = { kind: 'home' }

    expect(getForumotionPage(value, content)).toEqual(expected)
  })

  it('should return home for a topic without a forum in the breadcrumb', () => {
    const value = 'https://alice.forumotion.com/t550-i-have-returned'
    const content = topicHtml.replace('f119-events', '')
    const expected: ForumotionPage = { kind: 'home' }

    expect(getForumotionPage(value, content)).toEqual(expected)
  })

  it('should return home for a breadcrumb that ends after its forum at no topic', () => {
    const value = 'https://alice.forumotion.com/c6-frontdesk'
    const content = topicHtml.replace('t550-i-have-returned', 'c6-frontdesk')
    const expected: ForumotionPage = { kind: 'home' }

    expect(getForumotionPage(value, content)).toEqual(expected)
  })

  it('should return home for a page without content', () => {
    const expected: ForumotionPage = { kind: 'home' }

    expect(getForumotionPage('https://alice.forumotion.com/', undefined)).toEqual(expected)
  })
})

describe('forumotionHandler', () => {
  describe('match', () => {
    it('should return true for a page with the userdata script', () => {
      const isMatch = forumotionHandler.match('https://www.leschevelus.com/', {
        content: userdataScript,
      })

      expect(isMatch).toBe(true)
    })

    it('should return false for a page without it', () => {
      expect(forumotionHandler.match('https://www.example.com/', { content: otherHtml })).toBe(
        false,
      )
    })

    it('should return true for a forum on a Forumotion domain without content', () => {
      const value = 'https://alice.forumotion.com/'

      expect(forumotionHandler.match(value, {})).toBe(true)
    })

    it('should return false for the Forumotion site', () => {
      const value = 'https://www.forumotion.com/'

      expect(forumotionHandler.match(value, { content: userdataScript })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the forum and latest topics feeds for a forum page', () => {
      const value = 'https://alice.forumotion.com/f104-the-nexus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.forumotion.com/feed/?f=104',
          hint: { key: 'forumotion:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/?f=104&type=atom',
          hint: { key: 'forumotion:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/',
          hint: { key: 'forumotion:latest-topics', label: 'Latest topics', format: 'rss' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/?type=atom',
          hint: { key: 'forumotion:latest-topics', label: 'Latest topics', format: 'atom' },
        },
      ]

      expect(forumotionHandler.resolve(value, { content: forumHtml })).toEqual(expected)
    })

    it('should return the feeds of the topic forum for a topic page', () => {
      const value = 'https://alice.forumotion.com/t550-i-have-returned'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.forumotion.com/feed/?f=119',
          hint: { key: 'forumotion:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/?f=119&type=atom',
          hint: { key: 'forumotion:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/',
          hint: { key: 'forumotion:latest-topics', label: 'Latest topics', format: 'rss' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/?type=atom',
          hint: { key: 'forumotion:latest-topics', label: 'Latest topics', format: 'atom' },
        },
      ]

      expect(forumotionHandler.resolve(value, { content: topicHtml })).toEqual(expected)
    })

    it('should return only the latest topics feeds for a made-up forum', () => {
      const value = 'https://alice.forumotion.com/f99999-zzqq'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://alice.forumotion.com/feed/',
          hint: { key: 'forumotion:latest-topics', label: 'Latest topics', format: 'rss' },
        },
        {
          uri: 'https://alice.forumotion.com/feed/?type=atom',
          hint: { key: 'forumotion:latest-topics', label: 'Latest topics', format: 'atom' },
        },
      ]

      expect(forumotionHandler.resolve(value, { content: missingForumHtml })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the forum hint for an Atom forum feed at /rss', () => {
      const value = 'https://example.forumotion.com/rss?f=12&type=atom'
      const expected: DiscoverUriHint = {
        key: 'forumotion:forum',
        label: 'Forum',
        format: 'atom',
      }

      expect(forumotionHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return an Atom forum feed at /rss as itself', async () => {
      const value = 'https://example.forumactif.fr/rss?f=12&type=atom'
      const options = {
        ...defaultPlatformOptions,
        handlers: [forumotionHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'forumotion:forum',
            label: 'Forum',
            format: 'atom',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
