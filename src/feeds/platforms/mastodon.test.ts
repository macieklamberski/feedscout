import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry } from '../../common/types.js'
import { isMastodonHeaders, isMastodonHtml, mastodonHandler } from './mastodon.js'

const mastodonHtml = '<html><head><meta name="generator" content="Mastodon v4.2.0"></head></html>'
const mastodonHeaders = new Headers({ server: 'Mastodon' })
const socialLinkHtml = `
  <ul>
    <li id="mastodon"><a href="https://example.social/@alice">Mastodon</a></li>
  </ul>
`

describe('isMastodonHtml', () => {
  it('should return true for standard Mastodon generator meta tag', () => {
    expect(isMastodonHtml('<meta name="generator" content="Mastodon v4.2.0">')).toBe(true)
  })

  it('should return true for case variations', () => {
    expect(isMastodonHtml('<meta name="generator" content="mastodon v4.0.0">')).toBe(true)
    expect(isMastodonHtml('<meta name="generator" content="MASTODON v4.0.0">')).toBe(true)
  })

  it('should return true for generator tag with single quotes', () => {
    expect(isMastodonHtml("<meta name='generator' content='Mastodon v4.2.0'>")).toBe(true)
  })

  it('should return true for tag within full HTML document', () => {
    const value = '<html><head><meta name="generator" content="Mastodon v4.2.0"></head></html>'

    expect(isMastodonHtml(value)).toBe(true)
  })

  it('should return true for the mastodon app root without generator', () => {
    expect(isMastodonHtml('<body><div class="app-holder" id="mastodon"></div></body>')).toBe(true)
  })

  it('should return true for a single-quoted mastodon app root', () => {
    expect(isMastodonHtml("<body><div class='app-holder' id='mastodon'></div></body>")).toBe(true)
  })

  it('should return false for a social link with the mastodon id', () => {
    expect(isMastodonHtml(socialLinkHtml)).toBe(false)
  })

  it('should return false for non-Mastodon generator', () => {
    expect(isMastodonHtml('<meta name="generator" content="WordPress 6.0">')).toBe(false)
  })

  it('should return false for HTML without generator tag', () => {
    expect(isMastodonHtml('<html><head><title>Test</title></head></html>')).toBe(false)
  })

  it('should return false for empty string', () => {
    expect(isMastodonHtml('')).toBe(false)
  })
})

describe('isMastodonHeaders', () => {
  it('should return true for Mastodon server header', () => {
    expect(isMastodonHeaders(new Headers({ server: 'Mastodon' }))).toBe(true)
  })

  it('should return true for case variations', () => {
    expect(isMastodonHeaders(new Headers({ server: 'mastodon' }))).toBe(true)
    expect(isMastodonHeaders(new Headers({ server: 'MASTODON' }))).toBe(true)
  })

  it('should return true for server header with version', () => {
    expect(isMastodonHeaders(new Headers({ server: 'Mastodon/4.2.0' }))).toBe(true)
  })

  it('should return true for server header containing Mastodon as substring', () => {
    expect(isMastodonHeaders(new Headers({ server: 'nginx (Mastodon)' }))).toBe(true)
  })

  it('should return false for non-Mastodon server', () => {
    expect(isMastodonHeaders(new Headers({ server: 'nginx' }))).toBe(false)
    expect(isMastodonHeaders(new Headers({ server: 'Apache' }))).toBe(false)
  })

  it('should return false for missing server header', () => {
    expect(isMastodonHeaders(new Headers())).toBe(false)
    expect(isMastodonHeaders(new Headers({ 'content-type': 'text/html' }))).toBe(false)
  })
})

describe('mastodonHandler', () => {
  describe('match', () => {
    it('should match profile path with Mastodon HTML', () => {
      expect(mastodonHandler.match('https://example.com/@Bob', { content: mastodonHtml })).toBe(
        true,
      )
    })

    it('should match profile path with Mastodon server header', () => {
      const isMatch = mastodonHandler.match('https://example.com/@user', {
        headers: mastodonHeaders,
      })

      expect(isMatch).toBe(true)
    })

    it('should not match without Mastodon HTML signals', () => {
      expect(mastodonHandler.match('https://example.com/@user', { content: '<html></html>' })).toBe(
        false,
      )
    })

    it('should not match without Mastodon header signals', () => {
      const headers = new Headers({ server: 'nginx' })

      expect(mastodonHandler.match('https://example.com/@user', { headers })).toBe(false)
    })

    it('should not match without content and headers', () => {
      expect(mastodonHandler.match('https://example.com/@user', {})).toBe(false)
    })

    it('should not match a blog tag page with a mastodon social link', () => {
      const value = 'https://example.com/tags/hugo/'
      expect(mastodonHandler.match(value, { content: socialLinkHtml })).toBe(false)
    })

    it('should not match non-profile and non-tag paths', () => {
      expect(mastodonHandler.match('https://example.com/about', { content: mastodonHtml })).toBe(
        false,
      )
    })

    const pagelessUrls = [
      'https://example.com/',
      'https://example.com/users',
      'https://example.com/tags',
      'https://example.com/@',
    ]

    it.each(pagelessUrls)('should not match %s', (value) => {
      expect(mastodonHandler.match(value, { content: mastodonHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return RSS feed URL for user profile', () => {
      const value = 'https://example.com/@Bob'
      const expected = [
        {
          uri: 'https://example.com/@Bob.rss',
          hint: { key: 'mastodon:posts', label: 'Posts' },
        },
      ]

      expect(mastodonHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for hashtag page', () => {
      const value = 'https://example.com/tags/javascript'
      const expected = [
        {
          uri: 'https://example.com/tags/javascript.rss',
          hint: { key: 'mastodon:tag', label: 'Tag' },
        },
      ]

      expect(mastodonHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return tagged and profile feeds for /@user/tagged/{tag}', () => {
      const value = 'https://example.com/@Bob/tagged/mastodev'
      const expected = [
        {
          uri: 'https://example.com/@Bob/tagged/mastodev.rss',
          hint: { key: 'mastodon:tagged', label: 'Tagged' },
        },
        {
          uri: 'https://example.com/@Bob.rss',
          hint: { key: 'mastodon:posts', label: 'Posts' },
        },
      ]

      expect(mastodonHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the + of a tag as the page writes it', async () => {
      const value = 'https://example.com/@Bob/tagged/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://example.com/@Bob/tagged/c+plus.rss',
        hint: { key: 'mastodon:tagged', label: 'Tagged' },
      }
      const [taggedFeed] = await mastodonHandler.resolve(value, {})

      expect(taggedFeed).toEqual(expected)
    })

    it('should return empty array for non-matching paths', () => {
      expect(mastodonHandler.resolve('https://example.com/about', {})).toHaveLength(0)
    })

    it('should return replies and profile feeds for /@user/with_replies', () => {
      const value = 'https://example.com/@Bob/with_replies'
      const expected = [
        {
          uri: 'https://example.com/@Bob/with_replies.rss',
          hint: { key: 'mastodon:replies', label: 'Posts with replies' },
        },
        {
          uri: 'https://example.com/@Bob.rss',
          hint: { key: 'mastodon:posts', label: 'Posts' },
        },
      ]

      expect(mastodonHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return media and profile feeds for /@user/media', () => {
      const value = 'https://example.com/@Bob/media'
      const expected = [
        {
          uri: 'https://example.com/@Bob/media.rss',
          hint: { key: 'mastodon:media', label: 'Media' },
        },
        {
          uri: 'https://example.com/@Bob.rss',
          hint: { key: 'mastodon:posts', label: 'Posts' },
        },
      ]

      expect(mastodonHandler.resolve(value, {})).toEqual(expected)
    })
  })
})
