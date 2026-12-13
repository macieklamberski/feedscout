import { wix } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(wix.feeds)

export const isWixHtml = (content: string): boolean => {
  if (hasMetaContent(content, 'generator', 'Wix.com')) {
    return true
  }

  const script = findElement(content, (element) => {
    return (
      element.name === 'script' && wix.pages.readUrl(element.attribs.src ?? '')?.key === 'asset'
    )
  })

  return script !== undefined
}

export const isWixHeaders = (headers: Headers): boolean => {
  return headers.has('x-wix-request-id')
}

// A free site reads only on its account host, and a site on its own domain only with any host
// allowed. An account host outside a free site reads as neither, since its root answers 404.
const readWixPage = (url: string) => {
  return wix.pages.readUrl(url) ?? wix.pages.readUrl(url, { isAnyHost: true })
}

export const wixHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isWixHtml, headers: isWixHeaders }, url)) {
      return false
    }

    const page = readWixPage(url)

    return page !== undefined && page.key !== 'asset'
  },

  resolve: (url) => {
    const page = readWixPage(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || page.key === 'asset' || !pageFeeds) {
      return []
    }

    if (page.key === 'freeSite') {
      return [pageFeeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
