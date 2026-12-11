import { detectAtomFeed, detectJsonFeed, detectRdfFeed, detectRssFeed, parseFeed } from 'feedsmith'
import {
  archiveExtensions,
  audioExtensions,
  codeExtensions,
  documentExtensions,
  flashExtensions,
  fontExtensions,
  imageExtensions,
  installerExtensions,
  isHttpUrl,
  parseUrl,
  repairUrl,
  resolveUrl,
  subtitleExtensions,
  videoExtensions,
} from 'trousse'
import type {
  ComposeResolveUrlFn,
  DiscoverRepairUrlFn,
  DiscoverResolveSiteUrlFn,
  DiscoverResolveUrlFn,
  FetchFn,
} from '../types.js'
import { attempt, getFeedSiteUrl, htmlAcceptHeader } from './utils.js'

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

export const defaultRepairUrlFn: DiscoverRepairUrlFn = repairUrl

export const defaultResolveUrlFn: DiscoverResolveUrlFn = (url, baseUrl) => {
  // resolveUrl answers nothing for a URL of another scheme or one that does not parse. URL resolves
  // the first, which the guard drops, and throws on the second, so a malformed URL reaches onError.
  // biome-ignore lint/plugin/noBareNewUrl: A malformed url throws to the caller.
  return parseUrl(resolveUrl(url, baseUrl))?.href ?? new URL(url, baseUrl).href
}

// Repairs, then resolves, then drops a result that is not an absolute http(s) URL.
export const composeResolveUrlFn: ComposeResolveUrlFn = (hooks) => {
  const resolveUrlFn = hooks.resolveUrlFn ?? defaultResolveUrlFn
  // TODO: Drop in the next major. A custom resolveUrlFn written for trousse 3 repairs on its own,
  // so the default repair would decode entities twice.
  const isRepairOff = hooks.resolveUrlFn !== undefined && hooks.repairUrlFn === undefined
  const repairUrlFn = hooks.repairUrlFn ?? defaultRepairUrlFn

  return (url, baseUrl) => {
    const repairedUrl = isRepairOff ? url : repairUrlFn(url, baseUrl)
    const resolvedUrl = resolveUrlFn(repairedUrl, baseUrl)

    if (!resolvedUrl || !isHttpUrl(resolvedUrl)) {
      return
    }

    return resolvedUrl
  }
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

  const inputUrl = parseUrl(input.url)
  const feedSiteUrl = getFeedSiteUrl(parsed)
  // Resolve relative site URLs against the feed URL.
  const resolvedSiteUrl = feedSiteUrl
    ? attempt(() => resolveUrlFn(feedSiteUrl, input.url), undefined, 'resolveUrlFn', undefined)
    : undefined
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
  const originUrl = inputUrl ? parseUrl(inputUrl.origin) : undefined

  if (!originUrl || originUrl.href === inputUrl?.href) {
    return
  }

  return originUrl.origin
}
