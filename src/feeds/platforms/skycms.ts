import { skycms } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: page.

const feeds = withHintLabels(skycms.feeds)

const readHref = (linkUrl: string | undefined) => {
  return skycms.pages.readUrl(linkUrl ?? '', { isAnyHost: true })
}

// SkyCMS sets its counter cookie whenever the page differs from the one the cookie holds.
export const isSkycmsHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('skycms_PageCounter')
}

// The bulletin template loads its icons from `/cms/public/image/default/bip_v{n}/`, or from
// `/clients/cms_{client}/image/default/bip/` when branded, so the marker holds without headers.
export const isSkycmsHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (!hasRowText(content, readLink, skycms.pages, 'template')) {
    return false
  }

  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readHref(readLinkAttribute(element, 'href', readLink))?.key === 'template'
    )
  })

  return link !== undefined
}

// Only the public information bulletin template serves page feeds, and every page of it links
// the list of those feeds. A SkyCMS municipal site answers `/rss/{id}/{slug}.html` with 404.
export const hasSkycmsRssList = (
  content: string | undefined,
  url: string,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): boolean => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      readHref(readLinkAttribute(element, 'href', readLink))?.key === 'rss-list'
    )
  })

  return link !== undefined
}

export const skycmsHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    const markers = { html: isSkycmsHtml, headers: isSkycmsHeaders }

    if (!hasMarker(content, headers, markers, getReadLink(url, context))) {
      return false
    }

    if (!hasSkycmsRssList(content, url, getReadLink(url, context))) {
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
