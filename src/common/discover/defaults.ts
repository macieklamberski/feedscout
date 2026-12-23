import { detectAtomFeed, detectJsonFeed, detectRdfFeed, detectRssFeed, parseFeed } from 'feedsmith'
import {
  archiveExtensions,
  audioExtensions,
  type ComposedUrlHooks,
  codeExtensions,
  composeUrlHooks,
  documentExtensions,
  flashExtensions,
  fontExtensions,
  imageExtensions,
  installerExtensions,
  isPresent,
  normalizeUrl,
  parseUrl,
  resolveUrl,
  subtitleExtensions,
  type UrlHookThrowFn,
  videoExtensions,
} from 'trousse'
import { defaultPlatforms } from 'urlatlas'
import type {
  DiscoverOnErrorFn,
  DiscoverResolveSiteUrlFn,
  DiscoverUrlHooks,
  FetchFn,
  ResolveUrlFn,
} from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'
import { attempt, getFeedSiteUrl, htmlAcceptHeader, reportError, samePageOptions } from './utils.js'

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

export const defaultResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
  // An empty link names no URL, where URL would resolve it to the base itself.
  if (!url) {
    return
  }

  // resolveUrl keeps an absolute URL as written. It answers nothing for a URL of another scheme or
  // one that does not parse. URL resolves the first, which the guard drops, and throws on the
  // second, so a malformed URL reaches onError.
  // biome-ignore lint/plugin/noBareNewUrl: A malformed url throws to the caller.
  // biome-ignore lint/plugin/noUrlHookBypass: The default resolveUrlFn is a hook the composition wraps, so it calls the raw resolve.
  return resolveUrl(url, baseUrl) ?? new URL(url, baseUrl).href
}

// The error context has no repairUrlFn or matchUrlFn phase, so a throw in either reports under
// resolveUrlFn and platformHandler.
const createUrlHookThrowFn = (onError: DiscoverOnErrorFn | undefined): UrlHookThrowFn => {
  return (error, info) => {
    const phase = info.hook === 'matchUrlFn' ? 'platformHandler' : 'resolveUrlFn'

    reportError(onError, error, { phase, url: info.url })
  }
}

// The caller's url hooks for a url a caller passes in, a feed or a response names. A malformed url
// the default cannot resolve is reported.
export const composeDiscoverUrlHooks = (hooks: DiscoverUrlHooks): ComposedUrlHooks => {
  return composeUrlHooks({
    repairUrlFn: hooks.repairUrlFn,
    resolveUrlFn: hooks.resolveUrlFn ?? defaultResolveUrlFn,
    matchUrlFn: hooks.matchUrlFn,
    onThrow: createUrlHookThrowFn(hooks.onError),
  })
}

// The same hooks for a link a platform handler reads from its page. A malformed link the default
// cannot resolve, such as an asset link read with no base, is not reported: it is a site bug.
export const composeLinkUrlHooks = (hooks: DiscoverUrlHooks): ComposedUrlHooks => {
  return composeDiscoverUrlHooks({ ...hooks, resolveUrlFn: hooks.resolveUrlFn ?? resolveUrl })
}

const isSameSite = (siteUrl: string, otherUrl: string): boolean => {
  return normalizeUrl(siteUrl, samePageOptions) === normalizeUrl(otherUrl, samePageOptions)
}

// The page a platform feed follows, read from the feed URL, when the site the feed names is a page
// of the whole platform. Any other site a feed names is right, such as its author's own domain.
const getFeedOwnPage = (feedUrl: string, siteUrl: string): string | undefined => {
  const platform = defaultPlatforms.find((platform) => platform.isOwnHost(feedUrl))

  if (
    !platform?.placeholderSites?.some((placeholderSite) => isSameSite(placeholderSite, siteUrl))
  ) {
    return
  }

  return platform.pages.getMainUrl(feedUrl)
}

// A feed on a platform that names no site can still name its author's page there. An author page
// anywhere else, such as a social profile in a self-hosted feed, is not the site of the feed.
const getFeedAuthorPage = (parsed: FeedMethodData, feedUrl: string): string | undefined => {
  if (parsed.format !== 'atom') {
    return
  }

  const authorUrls = parsed.feed.authors?.map((author) => author.uri).filter(isPresent) ?? []
  const platform = defaultPlatforms.find((platform) => platform.isOwnHost(feedUrl))

  return authorUrls.find((authorUrl) => platform?.pages.readUrl(authorUrl))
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
  const feedSiteUrl = getFeedSiteUrl(parsed) ?? getFeedAuthorPage(parsed, input.url)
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

  const ownPageUrl = siteUrl ? getFeedOwnPage(input.url, siteUrl.href) : undefined

  if (ownPageUrl && ownPageUrl !== inputUrl?.href) {
    return ownPageUrl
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
