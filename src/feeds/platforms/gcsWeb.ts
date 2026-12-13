import { isHostOrSubdomainOf, parseUrl } from 'trousse'
import { gcsWeb } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  type Element,
  findElement,
  isRootOfPage,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: events, news-releases, sec-filings.

const domains = gcsWeb.hosts.tenant

const feeds = withHintLabels(gcsWeb.feeds)

const getAssetUrl = (element: Element | undefined, readLink: ReadLinkFn): string | undefined => {
  return readLinkAttribute(element, 'href', readLink) ?? readLinkAttribute(element, 'src', readLink)
}

export const isGcsWebPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): boolean => {
  const readLink = createReadLink(url, resolveUrlFn)
  const asset = findElement(content, (element) => {
    const elementUrl = getAssetUrl(element, readLink) ?? ''

    return gcsWeb.pages.readUrl(elementUrl, { isAnyHost: true })?.key === 'asset'
  })
  const assetUrl = parseUrl(getAssetUrl(asset, readLink))

  if (!assetUrl) {
    return false
  }

  return isRootOfPage(assetUrl.origin, url)
}

export const gcsWebHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return gcsWeb.pages.readUrl(url)?.key === 'site'
    }

    return isGcsWebPage(url, content, resolveUrlFn)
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
