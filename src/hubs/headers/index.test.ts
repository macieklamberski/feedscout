import { describe, expect, it } from 'bun:test'
import { composeDiscoverHooks } from '../../common/discover/defaults.js'
import type { ResolveUrlFn } from '../../common/types.js'
import { discoverHubsFromHeaders } from './index.js'

describe('discoverHubsFromHeaders', () => {
  const resolveUrlFn = composeDiscoverHooks({}).resolveUrl

  it('should discover hub and self from Link headers', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel="hub", <https://example.com/feed.xml>; rel="self"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should use baseUrl as topic when self link is missing', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel="hub"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should handle multiple Link headers with other relations', () => {
    const headers = new Headers({
      link: '<https://example.com/>; rel="alternate", <https://hub.example.com/>; rel="hub", <https://example.com/feed.xml>; rel="self"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should return empty array when no hub found', () => {
    const headers = new Headers({
      link: '<https://example.com/feed.xml>; rel="self"',
    })
    const value = discoverHubsFromHeaders(headers, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should return empty array when no Link header present', () => {
    const headers = new Headers()
    const value = discoverHubsFromHeaders(headers, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should handle case-insensitive rel attribute', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel="HUB", <https://example.com/feed.xml>; rel="SELF"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should return all hubs when multiple hubs present', () => {
    const headers = new Headers({
      link: '<https://hub1.example.com/>; rel="hub", <https://hub2.example.com/>; rel="hub"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should handle malformed Link header gracefully', () => {
    const headers = new Headers({
      link: 'invalid-link-header',
    })
    const value = discoverHubsFromHeaders(headers, {
      baseUrl: 'https://example.com/feed.xml',
      resolveUrlFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should handle quoted rel values', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel="hub"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should handle unquoted rel values', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel=hub',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should apply custom resolveUrlFn to hub and topic URLs', () => {
    const headers = new Headers({
      link: '</hub>; rel="hub", </feed.xml>; rel="self"',
    })
    const customResolveUrlFn = (url: string) => {
      return `https://custom.example.com${url}`
    }
    const value = discoverHubsFromHeaders(headers, {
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

  it('should resolve relative hub URL /hub in Link header', () => {
    const headers = new Headers({
      link: '</hub>; rel="hub"',
    })
    const value = discoverHubsFromHeaders(headers, {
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

  it('should drop the hub when resolveUrlFn returns undefined', () => {
    const headers = new Headers({
      link: '</hub>; rel="hub", </feed.xml>; rel="self"',
    })
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = discoverHubsFromHeaders(headers, {
      baseUrl: 'https://example.com/',
      resolveUrlFn: resolveNothingFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should take the first self link that resolves as the topic', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel="hub", <mailto:author@example.com>; rel="self", <https://example.com/feed.xml>; rel="self"',
    })
    const value = discoverHubsFromHeaders(headers, {
      baseUrl: 'https://example.com/',
      resolveUrlFn,
    })
    const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' }]

    expect(value).toEqual(expected)
  })

  it('should use first self entry when multiple rel="self" are present', () => {
    const headers = new Headers({
      link: '<https://hub.example.com/>; rel="hub", <https://example.com/first.xml>; rel="self", <https://example.com/second.xml>; rel="self"',
    })
    const value = discoverHubsFromHeaders(headers, {
      baseUrl: 'https://example.com/',
      resolveUrlFn,
    })
    const expected = [
      {
        hub: 'https://hub.example.com/',
        topic: 'https://example.com/first.xml',
      },
    ]

    expect(value).toEqual(expected)
  })
})
