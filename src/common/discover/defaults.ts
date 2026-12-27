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
  getOrigin,
  imageExtensions,
  installerExtensions,
  isPresent,
  normalizeUrl,
  parseUrl,
  subtitleExtensions,
  trimObject,
  videoExtensions,
} from 'trousse'
import { defaultPlatforms, type Platform } from 'urlatlas'
import type { DiscoverResolveSiteUrlFn, DiscoverUrlHooks, FetchFn } from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'
import {
  attempt,
  getFeedSiteUrl,
  htmlAcceptHeader,
  reportError,
  resolveFeedBaseUrl,
  samePageOptions,
} from './utils.js'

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

// The caller's url hooks for one run. Every throw is reported to onError. The error context has no
// repairUrlFn or matchUrlFn phase, so a throw in either reports under resolveUrlFn and
// platformHandler.
export const composeDiscoverHooks = (urlHooks: DiscoverUrlHooks): ComposedUrlHooks => {
  const { repairUrlFn, resolveUrlFn, matchUrlFn, onError } = urlHooks

  return composeUrlHooks({
    repairUrlFn,
    resolveUrlFn,
    matchUrlFn,
    onThrow: (error, { hook, url }) => {
      const phase = hook === 'matchUrlFn' ? 'platformHandler' : 'resolveUrlFn'

      reportError(onError, error, { phase, url })
    },
  })
}

// The run's hooks, with the ones the options of a single method set in place of the run's own.
export const composeMethodHooks = (
  urlHooks: DiscoverUrlHooks,
  methodOptions: Record<string, unknown>,
): ComposedUrlHooks => {
  return composeDiscoverHooks({ ...urlHooks, ...trimObject(methodOptions) })
}

// The site a feed names is a page of the whole platform, not one of its author. Any other site a
// feed names is right, such as its author's own domain.
const isPlaceholderSite = (
  platform: Platform | undefined,
  siteUrl: string,
  matchUrl: ComposedUrlHooks['matchUrl'],
): boolean => {
  const siteKey = normalizeUrl(matchUrl(siteUrl), samePageOptions)

  return (platform?.placeholderSites ?? []).some((placeholderSite) => {
    return normalizeUrl(matchUrl(placeholderSite), samePageOptions) === siteKey
  })
}

const getFeedAuthorUrls = (parsed: FeedMethodData): Array<string> => {
  if (parsed.format !== 'atom') {
    return []
  }

  return parsed.feed.authors?.map((author) => author.uri).filter(isPresent) ?? []
}

// TODO: parseFeed is called here and again in discoverUrisFromFeed for the favicons
// discoverer. Consider caching the parsed result to avoid double parsing.
export const defaultResolveSiteUrlFn: DiscoverResolveSiteUrlFn = (
  input,
  resolveUrlFn,
  matchUrlFn,
) => {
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

  // biome-ignore lint/plugin/noUrlHookBypass: The input url came with its content, so it is parsed as spelled and never repaired.
  const inputUrl = parseUrl(input.url)
  const { matchUrl } = composeDiscoverHooks({ resolveUrlFn: (url) => url, matchUrlFn }).unrepaired
  const feedMatchUrl = matchUrl(input.url)
  const platform = defaultPlatforms.find((platform) => platform.isOwnHost(feedMatchUrl))
  const resolveLink = (link: string): string | undefined => {
    return attempt(
      () => resolveUrlFn(link, resolveFeedBaseUrl(parsed, input.url, resolveUrlFn)),
      undefined,
      'resolveUrlFn',
      undefined,
    )
  }
  const feedSiteUrl = getFeedSiteUrl(parsed)
  // A platform feed that names no site can name its author's page there. An author page anywhere
  // else, such as a social profile in a self-hosted feed, is not the site of the feed.
  const resolvedSiteUrl = feedSiteUrl
    ? resolveLink(feedSiteUrl)
    : getFeedAuthorUrls(parsed)
        .map(resolveLink)
        .filter(isPresent)
        .find((authorUrl) => platform?.pages.readUrl(matchUrl(authorUrl)))
  // biome-ignore lint/plugin/noUrlHookBypass: The site url is the answer of the resolveUrlFn this public function takes, typed as a plain string.
  const siteUrl = resolvedSiteUrl ? parseUrl(resolvedSiteUrl) : undefined

  // Strip fragment - fragments are client-side only and irrelevant for fetching.
  if (siteUrl) {
    siteUrl.hash = ''
  }

  const inputMatchUrl = matchUrl(inputUrl?.href)
  const ownPageUrl =
    siteUrl && isPlaceholderSite(platform, siteUrl.href, matchUrl)
      ? platform?.pages.getMainUrl(feedMatchUrl)
      : undefined

  if (ownPageUrl && matchUrl(ownPageUrl) !== inputMatchUrl) {
    return ownPageUrl
  }

  if (siteUrl && matchUrl(siteUrl.href) !== inputMatchUrl) {
    return siteUrl.href
  }

  // Fall back to origin if no site URL found in feed metadata or if it resolves to the feed
  // URL itself, unless the origin is the input too, which would re-fetch the same URL.
  const origin = getOrigin(input.url)

  if (!origin || matchUrl(`${origin}/`) === inputMatchUrl) {
    return
  }

  return origin
}
