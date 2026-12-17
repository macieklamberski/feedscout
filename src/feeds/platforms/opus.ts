import { anyWordMatchesAnyOf, execOn, getOrigin, parseResolvedUrl, startsWithAnyOf } from 'trousse'
import { opus } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  composeHint,
  findElements,
  getReadLink,
  hasMarker,
  isRootOfPage,
  type ReadLinkFn,
  readLinkAttribute,
  readPageUrl,
} from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type OpusPage = { kind: 'collection' | 'search'; feedUrl: string }

// Every OPUS 4 layout ships the core `frontdoorutil.js` under the install root, as in
// `/opus4/layouts/opus4-zwi2/js/frontdoorutil.js`, whatever the layout is named.
const assetRootRegex = /["']([^"'\s]*?)\/layouts\/[^/"'\s]+\/js\/frontdoorutil\.js/i
const trailingSlashRegex = /\/$/

const feeds = withHintLabels(opus.feeds)

// The platform method collapses `//` in the page url, which drops an empty facet and shifts the
// parameters after it, so the page's own feed link wins over the url built from the page url.
const getLinkedFeedUrl = (
  parsedUrl: URL,
  content: string | undefined,
  rootPath: string,
  readLink: ReadLinkFn,
): string | undefined => {
  const { host } = parsedUrl
  const feedPath = `${rootPath}/rss/index/index/`
  const links = findElements(content ?? '', (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate'])
  })

  for (const link of links) {
    const feedUrl = parseResolvedUrl(readLinkAttribute(link, 'href', readLink))

    if (!feedUrl) {
      continue
    }

    const { host: feedHost, pathname: feedPathname } = feedUrl

    if (feedHost === host && startsWithAnyOf(feedPathname, feedPath)) {
      return feedUrl.href
    }
  }
}

export const isOpusHtml = (content: string): boolean => {
  return assetRootRegex.test(content)
}

export const getOpusPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): OpusPage | undefined => {
  const parsedUrl = parseResolvedUrl(readPageUrl(url, readLink))
  const origin = getOrigin(parsedUrl)

  if (!parsedUrl || !origin) {
    return
  }

  const assetRoot = execOn(assetRootRegex, content)?.[1]
  const assetRootUrl = parseResolvedUrl(
    readLink(assetRoot === undefined ? undefined : `${assetRoot}/`),
  )

  if (!assetRootUrl || !isRootOfPage(assetRootUrl.href, parsedUrl.href)) {
    return
  }

  const rootPath = assetRootUrl.pathname.replace(trailingSlashRegex, '')
  const base = rootPath.split('/').filter(Boolean)
  const linkedFeedUrl = getLinkedFeedUrl(parsedUrl, content, rootPath, readLink)

  if (linkedFeedUrl) {
    // The table refuses an empty facet, as `yearfq//`, and only a search carries facets.
    const kind = opus.feeds.readUrl(linkedFeedUrl, { isAnyHost: true, base })?.key ?? 'search'

    return { kind, feedUrl: linkedFeedUrl }
  }

  const page = opus.pages.readUrl(url, { isAnyHost: true, base })

  const kind = page?.key === 'collection' || page?.key === 'search' ? page.key : undefined
  const feedUrl =
    kind && feeds.getFeedUrl(kind, { values: page?.values, rawValues: page?.rawValues })

  if (!kind || !feedUrl) {
    return
  }

  return { kind, feedUrl }
}

export const opusHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isOpusHtml })) {
      return false
    }

    return getOpusPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const page = getOpusPage(url, context.content, getReadLink(url, context))

    if (!page) {
      return []
    }

    if (page.kind === 'collection') {
      return [{ uri: page.feedUrl, hint: composeHint('opus:collection', 'rss') }]
    }

    return [{ uri: page.feedUrl, hint: composeHint('opus:search', 'rss') }]
  },
}
