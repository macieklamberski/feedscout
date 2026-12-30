import { describe, expect, it } from 'bun:test'
import { composeDiscoverHooks } from '../../common/discover/defaults.js'
import type { ResolveUrlFn } from '../../common/types.js'
import { discoverHubsFromHtml } from './index.js'

describe('discoverHubsFromHtml', () => {
  const resolveUrlFn = composeDiscoverHooks({}).resolveUrl

  it('should discover hub and self from link elements', () => {
    const html = `
      <html>
        <head>
          <link rel="hub" href="https://hub.example.com/">
          <link rel="self" href="https://example.com/feed.xml">
        </head>
      </html>
    `
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/feed.xml',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should use baseUrl as topic when self link is missing', () => {
    const html = '<link rel="hub" href="https://hub.example.com/">'
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should resolve relative URLs against base URL', () => {
    const html = '<link rel="hub" href="/websub">'
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/page', resolveUrlFn })
    const expected = [
      {
        hub: 'https://example.com/websub',
        topic: 'https://example.com/page',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should handle case-insensitive rel attribute', () => {
    const html = '<link rel="HUB" href="https://hub.example.com/">'
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should return empty array when no hub found', () => {
    const html = '<link rel="self" href="https://example.com/feed.xml">'
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })

    expect(value).toHaveLength(0)
  })

  it('should return empty array for empty content', () => {
    const value = discoverHubsFromHtml('', { baseUrl: 'https://example.com/', resolveUrlFn })

    expect(value).toHaveLength(0)
  })

  it('should return all hubs when multiple hubs present', () => {
    const html = `
      <link rel="hub" href="https://hub1.example.com/">
      <link rel="hub" href="https://hub2.example.com/">
    `
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [
      {
        hub: 'https://hub1.example.com/',
        topic: 'https://example.com/',
      },
      {
        hub: 'https://hub2.example.com/',
        topic: 'https://example.com/',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should apply custom resolveUrlFn', () => {
    const html = '<link rel="hub" href="/hub">'
    const customResolveUrlFn = (url: string) => {
      return url.startsWith('/') ? `https://custom.example.com${url}` : url
    }
    const value = discoverHubsFromHtml(html, {
      baseUrl: 'https://example.com/',
      resolveUrlFn: customResolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://custom.example.com/hub',
        topic: 'https://example.com/',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should drop the hub when resolveUrlFn returns undefined', () => {
    const html = '<link rel="hub" href="/hub"><link rel="self" href="/feed.xml">'
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = discoverHubsFromHtml(html, {
      baseUrl: 'https://example.com/',
      resolveUrlFn: resolveNothingFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should drop the hubs when resolveUrlFn refuses the self link', () => {
    const html = '<link rel="hub" href="/hub"><link rel="self" href="/feed.xml">'
    const refuseSelfFn: ResolveUrlFn = (url, base) => {
      return url === '/feed.xml' ? undefined : new URL(url, base).href
    }
    const value = discoverHubsFromHtml(html, {
      baseUrl: 'https://example.com/',
      resolveUrlFn: refuseSelfFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should take the first self link that resolves as the topic', () => {
    const html = `
      <link rel="hub" href="https://hub.example.com/">
      <link rel="self" href="mailto:author@example.com">
      <link rel="self" href="https://example.com/feed.xml">
    `
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' }]

    expect(value).toEqual(expected)
  })

  it('should use baseUrl as topic when self link has empty href', () => {
    const html = '<link rel="hub" href="https://hub.example.com/"><link rel="self" href="">'
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/',
      },
    ]

    expect(value).toEqual(expected)
  })

  it('should handle malformed HTML with unclosed tags', () => {
    const html = '<link rel="hub" href="https://hub.example.com/"><div><span'
    const value = discoverHubsFromHtml(html, { baseUrl: 'https://example.com/', resolveUrlFn })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/',
      },
    ]

    expect(value).toEqual(expected)
  })
})
