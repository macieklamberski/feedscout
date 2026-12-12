import { parseUrl } from 'trousse'
import { skycms } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: page.

const feeds = withHintLabels(skycms.feeds)

const readHref = (href: string | undefined, url: string | undefined) => {
  return skycms.pages.readUrl(parseUrl(href, url)?.href ?? '', { isAnyHost: true })
}

// SkyCMS sets its counter cookie whenever the page differs from the one the cookie holds.
export const isSkycmsHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('skycms_PageCounter')
}

// The bulletin template loads its icons from `/cms/public/image/default/bip_v{n}/`, or from
// `/clients/cms_{client}/image/default/bip/` when branded, so the marker holds without headers.
export const isSkycmsHtml = (content: string, url?: string): boolean => {
  const link = findElement(content, (element) => {
    return element.name === 'link' && readHref(element.attribs.href, url)?.key === 'template'
  })

  return link !== undefined
}

// Only the public information bulletin template serves page feeds, and every page of it links
// the list of those feeds. A SkyCMS municipal site answers `/rss/{id}/{slug}.html` with 404.
export const hasSkycmsRssList = (content: string | undefined, url: string): boolean => {
  const link = findElement(content, (element) => {
    return element.name === 'a' && readHref(element.attribs.href, url)?.key === 'rss-list'
  })

  return link !== undefined
}

export const skycmsHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isSkycmsHtml, headers: isSkycmsHeaders }, url)) {
      return false
    }

    if (!hasSkycmsRssList(content, url)) {
      return false
    }

    return skycms.pages.readUrl(url, { isAnyHost: true })?.key === 'page'
  },

  resolve: (url) => {
    const page = skycms.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (page?.key !== 'page' || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    return [pageFeeds.getFeedEntry('page', { values, rawValues, format: 'rss' })]
  },
}
