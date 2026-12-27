import { type ComposedUrlHooks, coerceArray, isString } from 'trousse'
import { composeMethodHooks } from '../discover/defaults.js'
import type {
  DiscoverMethodsConfigInternal,
  DiscoverUrisResult,
  DiscoverUrlHooks,
  FetchFn,
  UriEntry,
} from '../types.js'
import { keepsServerSpelling } from '../utils.js'
import { readFeedUris } from './feed/index.js'
import { readGuessUris } from './guess/index.js'
import { discoverUrisFromHeaders } from './headers/index.js'
import { readHtmlUris } from './html/index.js'
import { readJsonLdUris } from './jsonLd/index.js'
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
  hooks: ComposedUrlHooks,
  baseUrl: string,
  answeredUrls: Array<string>,
): Array<UriEntry> => {
  const readMatchUrl = (uri: string): string => {
    const { matchUrl } = keepsServerSpelling(uri, answeredUrls, hooks) ? hooks.unrepaired : hooks

    return matchUrl(uri, baseUrl)
  }
  const matchedPlatformUris = platformUris.map(readMatchUrl)
  const isKept = (uri: string) => {
    const matchedUri = readMatchUrl(uri)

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
  urlHooks: DiscoverUrlHooks = {},
  answeredUrls: Array<string> = [],
): Promise<DiscoverUrisResult> => {
  const result: DiscoverUrisResult = {}

  if (config.platform) {
    const { content, headers, options } = config.platform
    const hooks = composeMethodHooks(urlHooks, options)
    const { onError } = urlHooks
    const entries = await readPlatformUris(
      content,
      headers,
      options,
      hooks,
      fetchFn,
      onError,
      answeredUrls,
    )

    if (entries.length > 0) {
      result.platform = entries
    }
  }

  if (config.feed) {
    const { content, baseUrl, options } = config.feed
    const { resolveUrl } = composeMethodHooks(urlHooks, options)
    const uris = readFeedUris(content, options, resolveUrl, baseUrl)

    if (uris.length > 0) {
      result.feed = uris.map((uri) => ({ uri }))
    }
  }

  if (config.html) {
    const { html, options } = config.html
    const { resolveUrl, repairUrl } = composeMethodHooks(urlHooks, options)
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
    const guesses = readGuessUris(options, composeMethodHooks(urlHooks, options))
    const handlers = config.platform?.options.handlers ?? []
    const platformHooks = composeMethodHooks(urlHooks, config.platform?.options ?? {})
    const uris = excludeGuesses(
      guesses,
      handlers,
      platformUris,
      platformHooks,
      options.baseUrl,
      answeredUrls,
    )

    if (uris.length > 0) {
      result.guess = uris.map((uri) => ({ uri }))
    }
  }

  if (config.jsonLd) {
    const { content, options } = config.jsonLd
    const { resolveUrl } = composeMethodHooks(urlHooks, options)
    const uris = readJsonLdUris(content, options.baseUrl, resolveUrl)

    if (uris.length > 0) {
      result.jsonLd = uris.map((uri) => ({ uri }))
    }
  }

  return result
}
