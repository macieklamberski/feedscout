import { describe, expect, it } from 'bun:test'
import { defaultResolveUrlFn } from '../common/discover/defaults.js'
import type { DiscoverResolveUrlFn } from '../common/types.js'
import type { HubResult } from './discover/types.js'
import { toHubResults } from './utils.js'

describe('toHubResults', () => {
  const throwingResolveUrlFn: DiscoverResolveUrlFn = () => {
    throw new Error('Resolve failed')
  }

  it('should drop a hub with a non-http scheme', () => {
    const value = toHubResults(
      ['javascript:subscribe()', 'mailto:hub@example.com', 'https://hub.example.com/'],
      undefined,
      'https://example.com/page',
      defaultResolveUrlFn,
    )
    const expected = [{ hub: 'https://hub.example.com/', topic: 'https://example.com/page' }]

    expect(value).toEqual(expected)
  })

  it('should drop a hub when resolveUrlFn returns undefined', () => {
    const resolveNothingFn: DiscoverResolveUrlFn = () => undefined
    const value = toHubResults(
      ['https://hub.example.com/'],
      undefined,
      'https://example.com/',
      resolveNothingFn,
    )

    expect(value).toHaveLength(0)
  })

  it('should drop a relative hub and report the error when resolving throws', () => {
    const errors: Array<unknown> = []
    const value = toHubResults(
      ['/hub'],
      undefined,
      'https://example.com/',
      throwingResolveUrlFn,
      (error) => {
        errors.push(error)
      },
    )

    expect(value).toHaveLength(0)
    expect(errors).toHaveLength(1)
  })

  it('should keep an absolute hub and topic when resolving throws', () => {
    const value = toHubResults(
      ['https://hub.example.com/'],
      'https://example.com/feed.xml',
      'https://example.com/',
      throwingResolveUrlFn,
    )
    const expected: Array<HubResult> = [
      { hub: 'https://hub.example.com/', topic: 'https://example.com/feed.xml' },
    ]

    expect(value).toEqual(expected)
  })

  it('should use the base URL as the topic when the self URL resolves to nothing', () => {
    const value = toHubResults(
      ['https://hub.example.com/'],
      '/feed.xml',
      'https://example.com/',
      throwingResolveUrlFn,
    )
    const expected: Array<HubResult> = [
      { hub: 'https://hub.example.com/', topic: 'https://example.com/' },
    ]

    expect(value).toEqual(expected)
  })
})
