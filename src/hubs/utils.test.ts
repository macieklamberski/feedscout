import { describe, expect, it } from 'bun:test'
import { composeDiscoverHooks } from '../common/discover/defaults.js'
import type { ResolveUrlFn } from '../common/types.js'
import type { HubResult } from './discover/types.js'
import { toHubResults } from './utils.js'

describe('toHubResults', () => {
  const throwingResolveUrlFn: ResolveUrlFn = () => {
    throw new Error('Resolve failed')
  }
  const resolveUrlFn = composeDiscoverHooks({}).resolveUrl
  const throwingHooks = composeDiscoverHooks({ resolveUrlFn: throwingResolveUrlFn })

  it('should drop a hub with a non-http scheme', () => {
    const value = toHubResults(
      ['javascript:subscribe()', 'mailto:hub@example.com', 'https://hub.example.com/'],
      [],
      { baseUrl: 'https://example.com/page', resolveUrlFn },
    )
    const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/page' }]

    expect(value).toEqual(expected)
  })

  it('should drop a hub when resolveUrlFn returns undefined', () => {
    const resolveNothingFn: ResolveUrlFn = () => undefined
    const value = toHubResults(['https://hub.example.com/'], [], {
      baseUrl: 'https://example.com/',
      resolveUrlFn: resolveNothingFn,
    })

    expect(value).toHaveLength(0)
  })

  it('should drop a relative hub and report the error when resolving throws', () => {
    const errors: Array<unknown> = []
    const reportingHooks = composeDiscoverHooks({
      resolveUrlFn: throwingResolveUrlFn,
      onError: (error) => {
        errors.push(error)
      },
    })
    const value = toHubResults(['/hub'], [], {
      baseUrl: 'https://example.com/',
      resolveUrlFn: reportingHooks.resolveUrl,
    })

    expect(value).toHaveLength(0)
    expect(errors).toHaveLength(1)
  })

  it('should keep an absolute hub and topic when resolving throws', () => {
    const value = toHubResults(['https://hub.example.com/'], ['https://example.com/feed.xml'], {
      baseUrl: 'https://example.com/',
      resolveUrlFn: throwingHooks.resolveUrl,
    })
    const expected: Array<HubResult> = [
      { hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' },
    ]

    expect(value).toEqual(expected)
  })

  it('should take the first self URL that resolves as the topic', () => {
    const value = toHubResults(
      ['https://hub.example.com/'],
      ['mailto:author@example.com', 'https://example.com/feed.xml', 'https://example.com/atom.xml'],
      { baseUrl: 'https://example.com/', resolveUrlFn },
    )
    const expected: Array<HubResult> = [
      { hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' },
    ]

    expect(value).toEqual(expected)
  })

  it('should return no hubs when the self URL resolves to nothing', () => {
    const value = toHubResults(['https://hub.example.com/'], ['/feed.xml'], {
      baseUrl: 'https://example.com/',
      resolveUrlFn: throwingHooks.resolveUrl,
    })

    expect(value).toHaveLength(0)
  })
})
