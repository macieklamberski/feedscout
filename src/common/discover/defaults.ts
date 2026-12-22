import { detectAtomFeed, detectJsonFeed, detectRdfFeed, detectRssFeed, parseFeed } from 'feedsmith'
import {
  archiveExtensions,
  audioExtensions,
  codeExtensions,
  composeUrlHooks,
  documentExtensions,
  flashExtensions,
  fontExtensions,
  imageExtensions,
  installerExtensions,
  parseUrl,
  subtitleExtensions,
  type UrlHookThrowFn,
  videoExtensions,
} from 'trousse'
import type {
  ComposedDiscoverHooks,
  DiscoverOnErrorFn,
  DiscoverResolveSiteUrlFn,
  DiscoverUrlHooks,
  FetchFn,
} from '../types.js'
import { keepUrlFn } from '../utils.js'
import { attempt, getFeedSiteUrl, htmlAcceptHeader, reportError } from './utils.js'

// A podcast host's tracking prefix can put a feed segment in an episode's path, as in
// `pscrb.fm/rss/p/…/episode.mp3`, so a page link or a platform handler can offer a media file.
export const defaultIgnoredExtensions = [
  ...archiveExtensions,
  ...audioExtensions,
  ...codeExtensions,
  ...documentExtensions,
  ...flashExtensions,
  ...fontExtensions,
  ...imageExtensions,
  ...installerExtensions,
  ...subtitleExtensions,
  ...videoExtensions,
]

export const defaultFetchFn: FetchFn = async (url, options) => {
  const headers = new Headers(options?.headers)

  // Some servers answer a page with its feed for `*/*` alone and answer an empty Accept with 403.
  if (!headers.has('accept')) {
    headers.set('accept', htmlAcceptHeader)
  }

  const response = await fetch(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body,
  })

  return {
    headers: response.headers,
    body: await response.text(),
    url: response.url,
    status: response.status,
  }
}

// The error context has no repairUrlFn or matchUrlFn phase, so a throw in either reports under
// resolveUrlFn and platformHandler.
const createUrlHookThrowFn = (onError: DiscoverOnErrorFn | undefined): UrlHookThrowFn => {
  return (error, info) => {
    const phase = info.hook === 'matchUrlFn' ? 'platformHandler' : 'resolveUrlFn'

    reportError(onError, error, { phase, url: info.url })
  }
}

const composeHooks = (
  urlHooks: DiscoverUrlHooks,
  onThrow: UrlHookThrowFn | undefined,
): ComposedDiscoverHooks => {
  const { repairUrlFn, resolveUrlFn, matchUrlFn } = urlHooks

  return {
    urlHooks,
    link: composeUrlHooks({ repairUrlFn, resolveUrlFn, matchUrlFn, onThrow }),
    answer: composeUrlHooks({ repairUrlFn: keepUrlFn, resolveUrlFn, matchUrlFn, onThrow }),
  }
}

// The caller's url hooks for one run. Every throw is reported to onError.
export const composeDiscoverHooks = (urlHooks: DiscoverUrlHooks): ComposedDiscoverHooks => {
  return composeHooks(urlHooks, createUrlHookThrowFn(urlHooks.onError))
}

// The same for an exported helper that takes no onError, so a throw reaches its caller.
export const composeHelperHooks = (urlHooks: DiscoverUrlHooks): ComposedDiscoverHooks => {
  return composeHooks(urlHooks, undefined)
}

// The run's hooks, with the ones the options of a single method set in place of the run's own.
export const overrideHooks = (
  hooks: ComposedDiscoverHooks,
  methodHooks: DiscoverUrlHooks,
): ComposedDiscoverHooks => {
  const { urlHooks } = hooks
  const { repairUrlFn, resolveUrlFn, matchUrlFn } = methodHooks

  if (!repairUrlFn && !resolveUrlFn && !matchUrlFn) {
    return hooks
  }

  return composeDiscoverHooks({
    repairUrlFn: repairUrlFn ?? urlHooks.repairUrlFn,
    resolveUrlFn: resolveUrlFn ?? urlHooks.resolveUrlFn,
    matchUrlFn: matchUrlFn ?? urlHooks.matchUrlFn,
    onError: urlHooks.onError,
  })
}

// TODO: parseFeed is called here and again in discoverUrisFromFeed for the favicons
// discoverer. Consider caching the parsed result to avoid double parsing.
export const defaultResolveSiteUrlFn: DiscoverResolveSiteUrlFn = (input, resolveUrlFn) => {
  // Non-feed input is the usual case, since favicons and blogrolls are mostly discovered from an
  // HTML page, so it is answered by detection and not by a failed parse.
  // TODO: Replace the four detectors with Feedsmith's detectFeed once it is released:
  // https://github.com/macieklamberski/feedsmith/pull/382
  const isFeed =
    detectRssFeed(input.content) ||
    detectAtomFeed(input.content) ||
    detectRdfFeed(input.content) ||
    detectJsonFeed(input.content)

  if (!input.content || !isFeed) {
    return
  }

  // A feed that does not parse gives no site URL, and a site link that does not resolve falls
  // back to the origin below. Both stay quiet: this function has no onError to report to, and it
  // is public, so callers rely on it returning nothing in these cases.
  const parsed = attempt(() => parseFeed(input.content), undefined, 'resolveSiteUrlFn', undefined)

  if (!parsed) {
    return
  }

  // biome-ignore lint/plugin/noUrlHookBypass: The input url is the caller's own feed url, which the site url is compared with as given.
  const inputUrl = parseUrl(input.url)
  const feedSiteUrl = getFeedSiteUrl(parsed)
  // Resolve relative site URLs against the feed URL.
  const resolvedSiteUrl = feedSiteUrl
    ? attempt(() => resolveUrlFn(feedSiteUrl, input.url), undefined, 'resolveUrlFn', undefined)
    : undefined
  // biome-ignore lint/plugin/noUrlHookBypass: The site url is the answer of the resolveUrlFn this public function takes, typed as a plain string.
  const siteUrl = resolvedSiteUrl ? parseUrl(resolvedSiteUrl) : undefined

  // Strip fragment - fragments are client-side only and irrelevant for fetching.
  if (siteUrl) {
    siteUrl.hash = ''
  }

  if (siteUrl && siteUrl.href !== inputUrl?.href) {
    return siteUrl.href
  }

  // Fall back to origin if no site URL found in feed metadata or if it resolves to the feed
  // URL itself, unless the origin is the input too, which would re-fetch the same URL.
  // biome-ignore lint/plugin/noUrlHookBypass: The origin comes from the input url parsed above.
  const originUrl = inputUrl ? parseUrl(inputUrl.origin) : undefined

  if (!originUrl || originUrl.href === inputUrl?.href) {
    return
  }

  return originUrl.origin
}
