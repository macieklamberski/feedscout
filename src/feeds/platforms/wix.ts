import { parseUrl } from 'trousse'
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

export const wixHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isWixHtml, headers: isWixHeaders }, url)) {
      return false
    }

    return parseUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = wix.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // A free site lives under a path on `{account}.wixsite.com` or `{account}.wixstudio.com`, whose
    // root answers 404.
    if (page?.key === 'freeSite') {
      return [pageFeeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
