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
  isHostOf,
  isPresent,
  parseUrl,
  resolveUrl,
  subtitleExtensions,
  type UrlHookThrowFn,
  videoExtensions,
} from 'trousse'
import { defaultPlatforms, deviantart, githubGist, lobsters, sourceforge } from 'urlatlas'
import type {
  DiscoverOnErrorFn,
  DiscoverResolveSiteUrlFn,
  DiscoverUrlHooks,
  FetchFn,
  ResolveUrlFn,
} from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'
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

const atomSuffixRegex = /\.atom\/?$/i
const usernameEndRegex = /[ /]/

// Sites of the company behind a platform, which its feeds name in place of their author's page.
// A feed that names its author's own domain is right, so only a measured host goes here.
// The page of such a feed is its URL without the suffix.
const operatorSites = [
  { platform: githubGist, hosts: ['github.blog'], feedSuffixRegex: atomSuffixRegex },
]

// The feed host has no pages, so the username comes from the feed table. A folder or search terms
// can follow it in the same parameter, as in `q=favby:yuumei/123` and `q=by:yuumei sort:time`.
const getDeviantartProfilePage = (feedUrl: string): string | undefined => {
  const feed = deviantart.feeds.readUrl(feedUrl)

  if (!feed || !('username' in feed.values)) {
    return
  }

  const [username] = feed.values.username.split(usernameEndRegex)

  return deviantart.pages.buildUrl('profile', { username })
}

const getLobstersUserPage = (feedUrl: string): string | undefined => {
  const page = lobsters.pages.readUrl(feedUrl)

  return lobsters.pages.buildUrl('user', page?.values, { rawValues: page?.rawValues })
}

const getSourceforgeProjectPage = (feedUrl: string): string | undefined => {
  const page = sourceforge.pages.readUrl(feedUrl)

  return sourceforge.pages.buildUrl('project', page?.values, { rawValues: page?.rawValues })
}

// Platforms whose feeds of one user or project name the platform's front page as their site.
// A feed of the whole platform has no such page, and its front page stays.
const frontPagePlatforms = [
  { platform: deviantart, getPageUrl: getDeviantartProfilePage },
  { platform: lobsters, getPageUrl: getLobstersUserPage },
  { platform: sourceforge, getPageUrl: getSourceforgeProjectPage },
]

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

  if (siteUrl && inputUrl) {
    const operatorSite = operatorSites.find(({ platform, hosts, feedSuffixRegex }) => {
      return (
        isHostOf(siteUrl, hosts) &&
        platform.isOwnHost(input.url) &&
        feedSuffixRegex.test(inputUrl.pathname)
      )
    })

    if (operatorSite) {
      inputUrl.pathname = inputUrl.pathname.replace(operatorSite.feedSuffixRegex, '')

      return inputUrl.href
    }

    const isFrontPage = siteUrl.pathname === '/' && !siteUrl.search
    const frontPagePlatform = frontPagePlatforms.find(({ platform }) => {
      return isFrontPage && platform.isOwnHost(siteUrl.href)
    })
    const feedPageUrl = frontPagePlatform?.getPageUrl(input.url)

    if (feedPageUrl) {
      return feedPageUrl
    }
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
