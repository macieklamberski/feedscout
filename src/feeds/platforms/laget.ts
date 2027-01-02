import { isHostOrSubdomainOf } from 'trousse'
import { laget } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: news.

const domains = laget.hosts.tenant

const assetTags = ['link', 'script']

const feeds = withHintLabels(laget.feeds)

// Both club templates load their stylesheets and scripts from the asset host, on an own domain too.
export const isLagetHtml = (content: string, resolveUrlFn?: ResolveUrlFn): boolean => {
  // A protocol-relative source takes its scheme from the base, and a relative one reads no asset.
  const readLink = createReadLink('https://laget.se', resolveUrlFn)
  const asset = findElement(content, (element) => {
    if (!assetTags.includes(element.name)) {
      return false
    }

    const source =
      readLinkAttribute(element, 'href', readLink) ?? readLinkAttribute(element, 'src', readLink)

    return source !== undefined && laget.pages.readUrl(source)?.key === 'asset'
  })

  return asset !== undefined
}

export const lagetHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return laget.pages.readUrl(url)?.key === 'team'
    }

    const markers = { html: (page: string) => isLagetHtml(page, resolveUrlFn) }

    return hasMarker(content, headers, markers)
  },

  resolve: (url) => {
    const page = laget.pages.readUrl(url)

    if (page?.key === 'team') {
      // The team page links its feed with the team spelled as the request spelled it.
      return [feeds.getFeedEntry('news', { values: page.values, rawValues: page.rawValues })]
    }

    const pageFeeds = feeds.forSite(url)

    if (isHostOrSubdomainOf(url, domains) || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('news')]
  },

  getFeedHint: feeds.getFeedHint,
}
