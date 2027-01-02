import { describe, expect, it } from 'bun:test'
import type { DiscoverErrorContext } from '../types.js'
import { attempt, reportError } from './errors.js'

describe('reportError', () => {
  it('should pass the error and the context to onError', () => {
    const calls: Array<{ error: unknown; context: DiscoverErrorContext }> = []
    const error = new Error('Resolver failed')

    reportError((error, context) => calls.push({ error, context }), error, {
      phase: 'resolveUrlFn',
      url: '/feed.xml',
    })
    const expected: Array<{ error: unknown; context: DiscoverErrorContext }> = [
      { error, context: { phase: 'resolveUrlFn', url: '/feed.xml' } },
    ]

    expect(calls).toEqual(expected)
  })

  it('should swallow an error thrown from onError', () => {
    const throwing = () => {
      reportError(
        () => {
          throw new Error('Broken callback')
        },
        new Error('Resolver failed'),
        { phase: 'resolveUrlFn' },
      )
    }

    expect(throwing).not.toThrow()
  })

  it('should do nothing when onError is undefined', () => {
    const throwing = () =>
      reportError(undefined, new Error('Resolver failed'), { phase: 'extractFn' })

    expect(throwing).not.toThrow()
  })

  it('should swallow a rejection from an async onError', async () => {
    const rejections: Array<unknown> = []
    const onUnhandledRejection = (reason: unknown) => {
      rejections.push(reason)
    }

    process.on('unhandledRejection', onUnhandledRejection)
    reportError(() => Promise.reject(new Error('Broken callback')), new Error('Resolver failed'), {
      phase: 'resolveUrlFn',
    })
    await new Promise((resolve) => setTimeout(resolve))
    process.off('unhandledRejection', onUnhandledRejection)

    expect(rejections).toHaveLength(0)
  })
})

describe('attempt', () => {
  it('should return the callback result', () => {
    const value = attempt(
      () => 'https://example.com/feed.xml',
      '/feed.xml',
      'resolveUrlFn',
      undefined,
    )
    const expected = 'https://example.com/feed.xml'

    expect(value).toBe(expected)
  })

  it('should return the fallback when the callback returns undefined', () => {
    const value = attempt(() => undefined, '/feed.xml', 'resolveUrlFn', undefined)
    const expected = '/feed.xml'

    expect(value).toBe(expected)
  })

  it('should return the fallback and report it as the URL when the callback throws', () => {
    const calls: Array<{ error: unknown; context: DiscoverErrorContext }> = []
    const error = new Error('Callback failed')
    const value = attempt(
      () => {
        throw error
      },
      'http://[malformed',
      'resolveUrlFn',
      (error, context) => calls.push({ error, context }),
    )
    const expectedCalls: Array<{ error: unknown; context: DiscoverErrorContext }> = [
      { error, context: { phase: 'resolveUrlFn', url: 'http://[malformed' } },
    ]

    expect(value).toBe('http://[malformed')
    expect(calls).toEqual(expectedCalls)
  })

  it('should report the given URL when the fallback is not a string', () => {
    const contexts: Array<DiscoverErrorContext> = []
    const value = attempt(
      () => {
        throw new Error('Callback failed')
      },
      undefined,
      'resolveSiteUrlFn',
      (_error, context) => contexts.push(context),
      'https://example.com/feed.xml',
    )
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'resolveSiteUrlFn', url: 'https://example.com/feed.xml' },
    ]

    expect(value).toBeUndefined()
    expect(contexts).toEqual(expectedContexts)
  })

  it('should report a rejected promise from an async callback', async () => {
    const contexts: Array<DiscoverErrorContext> = []

    attempt(
      () => Promise.reject(new Error('Async callback failed')),
      undefined,
      'onProgress',
      (_error, context) => contexts.push(context),
      'https://example.com/feed.xml',
    )
    await Promise.resolve()
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'onProgress', url: 'https://example.com/feed.xml' },
    ]

    expect(contexts).toEqual(expectedContexts)
  })

  it('should return the fallback and report a thenable that rejects', async () => {
    const contexts: Array<DiscoverErrorContext> = []
    const thenable: PromiseLike<string> = {
      // biome-ignore lint/suspicious/noThenProperty: A thenable is the input under test.
      then: (_onFulfilled, onRejected) => {
        // biome-ignore lint/plugin/noThen: The thenable under test hands its rejection to onRejected.
        return Promise.reject(new Error('Thenable failed')).then(undefined, onRejected)
      },
    }
    const value = attempt(
      () => thenable,
      '/feed.xml',
      'resolveUrlFn',
      (_error, context) => contexts.push(context),
    )
    await new Promise((resolve) => setTimeout(resolve))
    const expectedContexts: Array<DiscoverErrorContext> = [
      { phase: 'resolveUrlFn', url: '/feed.xml' },
    ]

    expect(value).toBe('/feed.xml')
    expect(contexts).toEqual(expectedContexts)
  })
})
