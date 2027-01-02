import { anyWordMatchesAnyOf, execOn, getOrigin, isHostOf, parseResolvedUrl } from 'trousse'
import { opus } from 'urlatlas'
import { trailingSlashRegex } from '../../common/constants.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils/feeds.js'
import { getReadLink, type ReadLinkFn, readPageUrl } from '../../common/utils/links.js'
import { hasMarker, isRootOfPage } from '../../common/utils/markers.js'
import { findElements, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type OpusPage = { kind: 'collection' | 'search'; feedUrl: string }

// Every OPUS 4 layout ships the core `frontdoorutil.js` under the install root, as in
// `/opus4/layouts/opus4-zwi2/js/frontdoorutil.js`, whatever the layout is named.
const assetRootRegex = /["']([^"'\s]*?)\/layouts\/[^/"'\s]+\/js\/frontdoorutil\.js/i

const feeds = withHintLabels(opus.feeds)

// The feed a page links on its own host wins over the one built from the page url.
const getLinkedFeed = (
  parsedUrl: URL,
  content: string | undefined,
  base: Array<string>,
  readLink: ReadLinkFn,
): OpusPage | undefined => {
  const links = findElements(content ?? '', (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate'])
  })

  for (const link of links) {
    const feedUrl = parseResolvedUrl(readLinkAttribute(link, 'href', readLink))

    if (!feedUrl || !isHostOf(feedUrl, parsedUrl.hostname)) {
      continue
    }

    const feed = opus.feeds.readUrl(feedUrl.href, { isAnyHost: true, base })

    if (feed) {
      return { kind: feed.key, feedUrl: feedUrl.href }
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
  const linkedFeed = getLinkedFeed(parsedUrl, content, base, readLink)

  if (linkedFeed) {
    return linkedFeed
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
