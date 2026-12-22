import { coerceArray, isString } from 'trousse'
import { composeDiscoverHooks, overrideHooks } from '../discover/defaults.js'
import type {
  ComposedDiscoverHooks,
  DiscoverMethodsConfigInternal,
  DiscoverOnErrorFn,
  DiscoverUrisResult,
  FetchFn,
  UriEntry,
} from '../types.js'
import { discoverUrisFromFeed } from './feed/index.js'
import { readGuessUris } from './guess/index.js'
import { discoverUrisFromHeaders } from './headers/index.js'
import { readHtmlUris } from './html/index.js'
import { getFeedHint, readPlatformUris } from './platform/index.js'
import type { PlatformHandler } from './platform/types.js'

// A guess is kept when no handler claims it as one of its feeds or the platform emitted it: a
// guessed `/feed.xml` on a platform host can be the feed of a user named feed. A handler reads a
// guess, and the guess compares with the platform's urls, as the caller's matchUrlFn gives it. An
// entry with alternatives keeps the ones that pass and is dropped when none do.
const excludeGuesses = (
  guesses: Array<UriEntry>,
  handlers: Array<PlatformHandler>,
  platformUris: Array<string>,
  hooks: ComposedDiscoverHooks,
  baseUrl: string,
): Array<UriEntry> => {
  const { matchUrl } = hooks.link
  const matchedPlatformUris = platformUris.map((uri) => matchUrl(uri, baseUrl))
  const isKept = (uri: string) => {
    const matchedUri = matchUrl(uri, baseUrl)

    if (matchedPlatformUris.includes(matchedUri)) {
      return true
    }

    return !getFeedHint(handlers, matchedUri)
  }

  return guesses.flatMap((guess): Array<UriEntry> => {
    const alternatives = coerceArray(guess).filter(isKept)

    if (alternatives.length === 0) {
      return []
    }

    if (isString(guess)) {
      return alternatives
    }

    return [alternatives]
  })
}

export const discoverUris = async (
  config: DiscoverMethodsConfigInternal,
  fetchFn?: FetchFn,
  onError?: DiscoverOnErrorFn,
  hooks: ComposedDiscoverHooks = composeDiscoverHooks({ onError }),
): Promise<DiscoverUrisResult> => {
  const result: DiscoverUrisResult = {}

  if (config.platform) {
    const { content, headers, options } = config.platform
    const platformHooks = overrideHooks(hooks, options)
    const entries = await readPlatformUris(content, headers, options, platformHooks, fetchFn)

    if (entries.length > 0) {
      result.platform = entries
    }
  }

  if (config.feed) {
    const uris = discoverUrisFromFeed(config.feed.content, config.feed.options)

    if (uris.length > 0) {
      result.feed = uris.map((uri) => ({ uri }))
    }
  }

  if (config.html) {
    const { html, options } = config.html
    const { resolveUrl, repairUrl } = overrideHooks(hooks, options).link
    const uris = readHtmlUris(html, options, resolveUrl, repairUrl)

    if (uris.length > 0) {
      result.html = uris.map((uri) => ({ uri }))
    }
  }

  if (config.headers) {
    const uris = discoverUrisFromHeaders(config.headers.headers, config.headers.options)

    if (uris.length > 0) {
      result.headers = uris.map((uri) => ({ uri }))
    }
  }

  if (config.guess) {
    const platformUris = result.platform?.flatMap((entry) => entry.uri) ?? []
    const { options } = config.guess
    const guesses = readGuessUris(options, overrideHooks(hooks, options))
    const handlers = config.platform?.options.handlers ?? []
    const platformHooks = overrideHooks(hooks, config.platform?.options ?? {})
    const uris = excludeGuesses(guesses, handlers, platformUris, platformHooks, options.baseUrl)

    if (uris.length > 0) {
      result.guess = uris.map((uri) => ({ uri }))
    }
  }

  return result
}
