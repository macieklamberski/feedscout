import { isHostOrSubdomainOf, parseResolvedUrl, type ResolvedUrl } from 'trousse'
import { gcsWeb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn, readPageUrl } from '../../common/utils/links.js'
import { hasRowText, isRootOfPage } from '../../common/utils/markers.js'
import { type Element, findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: events, news-releases, sec-filings.

const domains = gcsWeb.hosts.tenant

const feeds = withHintLabels(gcsWeb.feeds)

const getAssetUrl = (
  element: Element | undefined,
  readLink: ReadLinkFn,
): ResolvedUrl | undefined => {
  return readLinkAttribute(element, 'href', readLink) ?? readLinkAttribute(element, 'src', readLink)
}

export const isGcsWebPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): boolean => {
  if (!hasRowText(content, readLink, gcsWeb.pages, 'asset')) {
    return false
  }

  const asset = findElement(content, (element) => {
    const elementUrl = getAssetUrl(element, readLink) ?? ''

    return gcsWeb.pages.readUrl(elementUrl, { isAnyHost: true })?.key === 'asset'
  })
  const assetUrl = parseResolvedUrl(getAssetUrl(asset, readLink))

  if (!assetUrl) {
    return false
  }

  return isRootOfPage(assetUrl.origin, readPageUrl(url, readLink) ?? '')
}

export const gcsWebHandler: PlatformHandler = {
  match: (url, { content, ...context } = {}) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return gcsWeb.pages.readUrl(url)?.key === 'site'
    }

    return isGcsWebPage(url, content, getReadLink(url, context))
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    return [
      page.getFeedEntry('news-releases'),
      page.getFeedEntry('sec-filings'),
      page.getFeedEntry('events'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
