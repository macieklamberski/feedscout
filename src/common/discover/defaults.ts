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
  isNonEmptyString,
  parseUrl,
  repairUrl,
  resolveUrl,
  subtitleExtensions,
  videoExtensions,
} from 'trousse'
import type {
  ComposeResolveUrlFn,
  DiscoverResolveSiteUrlFn,
  DiscoverUrlHooks,
  FetchFn,
  RepairUrlFn,
  ResolveUrlFn,
} from '../types.js'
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

export const defaultRepairUrlFn: RepairUrlFn = repairUrl

export const defaultResolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
  // An empty link names no URL, where URL would resolve it to the base itself.
  if (!url) {
    return
  }

  // resolveUrl keeps an absolute URL as written. It answers nothing for a URL of another scheme or
  // one that does not parse. URL resolves the first, which the guard drops, and throws on the
  // second, so a malformed URL reaches onError.
  // biome-ignore lint/plugin/noBareNewUrl: A malformed url throws to the caller.
  return resolveUrl(url, baseUrl) ?? new URL(url, baseUrl).href
}

const getHttpUrl = (url: string | undefined): string | undefined => {
  if (!url || !isHttpUrl(url)) {
    return
  }

  return url
}

type UrlSteps = {
  repair: (url: string, baseUrl: string | undefined) => string
  resolve: (url: string, repairedUrl: string, baseUrl: string | undefined) => string | undefined
}

// A hook that throws counts as one that returned its input: the throw is reported, and the input
// goes on through the same steps as any other answer. A throwing resolve hands on the repaired
// URL, which the http(s) guard keeps when it is absolute and drops when it is relative.
const createUrlSteps = (hooks: DiscoverUrlHooks, fallbackResolveUrlFn: ResolveUrlFn): UrlSteps => {
  const repairUrlFn = hooks.repairUrlFn ?? defaultRepairUrlFn
  const resolveUrlFn = hooks.resolveUrlFn ?? fallbackResolveUrlFn
  const { onError } = hooks

  const repair: UrlSteps['repair'] = (url, baseUrl) => {
    return attempt(() => repairUrlFn(url, baseUrl), url, 'resolveUrlFn', onError)
  }

  const resolve: UrlSteps['resolve'] = (url, repairedUrl, baseUrl) => {
    try {
      return getHttpUrl(resolveUrlFn(repairedUrl, baseUrl))
    } catch (error) {
      reportError(onError, error, { phase: 'resolveUrlFn', url })

      return getHttpUrl(repairedUrl)
    }
  }

  return { repair, resolve }
}

// The repair step alone, for the URL a caller passes in, which has no base to resolve against.
export const composeRepairUrlFn = (hooks: DiscoverUrlHooks): RepairUrlFn => {
  return createUrlSteps(hooks, defaultResolveUrlFn).repair
}

// Repairs, then resolves, then drops a result that is not an absolute http(s) URL.
export const composeResolveUrlFn: ComposeResolveUrlFn = (hooks) => {
  const { repair, resolve } = createUrlSteps(hooks, defaultResolveUrlFn)

  return (url, baseUrl) => {
    return resolve(url, repair(url, baseUrl), baseUrl)
  }
}

// The resolve step alone, for a URL a method already repaired, so no URL is repaired twice: the
// default repairUrl decodes an entity, and a second pass decodes `&amp;lt;` on to `<`.
export const composeResolveOnlyUrlFn: ComposeResolveUrlFn = (hooks) => {
  const { resolve } = createUrlSteps(hooks, defaultResolveUrlFn)

  return (url, baseUrl) => {
    return resolve(url, url, baseUrl)
  }
}

// The same steps for a link a platform handler reads from its page. A link that repairs to blank
// names no URL, and so does one the default cannot resolve, such as an asset link read with no
// base, which is not reported: a malformed link is a site bug.
export const composeLinkResolveUrlFn: ComposeResolveUrlFn = (hooks) => {
  const { repair, resolve } = createUrlSteps(hooks, resolveUrl)

  return (url, baseUrl) => {
    const repairedUrl = repair(url, baseUrl)

    if (!isNonEmptyString(repairedUrl)) {
      return
    }

    return resolve(url, repairedUrl, baseUrl)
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
