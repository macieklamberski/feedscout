import { skycms } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: page.

export type SkycmsUrl = { kind: 'page'; pageId: string; slug: string }

const rssListRegex = /\/\d+\/lista-kanalow-rss\.html$/i
const templateRegex = /\/(?:cms\/public|clients\/cms_[^/]+)\/image\/default\/bip(?:_v\d+)?\//i

const feeds = withHintLabels(skycms.feeds)

// SkyCMS sets its counter cookie whenever the page differs from the one the cookie holds.
export const isSkycmsHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('skycms_PageCounter')
}

// The bulletin template loads its icons from `/cms/public/image/default/bip_v{n}/`, or from
// `/clients/cms_{client}/image/default/bip/` when branded, so the marker holds without headers.
export const isSkycmsHtml = (content: string): boolean => {
  const link = findElement(content, (element) => {
    return element.name === 'link' && templateRegex.test(element.attribs.href ?? '')
  })

  return link !== undefined
}

// Only the public information bulletin template serves page feeds, and every page of it links
// the list of those feeds. A SkyCMS municipal site answers `/rss/{id}/{slug}.html` with 404.
export const hasSkycmsRssList = (content: string | undefined): boolean => {
  const link = findElement(content, (element) => {
    return element.name === 'a' && rssListRegex.test(element.attribs.href ?? '')
  })

  return link !== undefined
}

export const parseSkycmsUrl = (url: string): SkycmsUrl | undefined => {
  const page = skycms.pages.readUrl(url, { isAnyHost: true })

  if (page?.key !== 'page') {
    return
  }

  return { kind: 'page', pageId: page.values.pageId, slug: page.values.slug }
}

export const skycmsHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isSkycmsHtml, headers: isSkycmsHeaders }, url)) {
      return false
    }

    if (!hasSkycmsRssList(content)) {
      return false
    }

    return parseSkycmsUrl(url) !== undefined
  },

  resolve: (url) => {
    const skycmsUrl = parseSkycmsUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!skycmsUrl || !pageFeeds) {
      return []
    }

    const { pageId, slug } = skycmsUrl
    const rawValues = skycms.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [pageFeeds.getFeedEntry('page', { values: { pageId, slug }, rawValues, format: 'rss' })]
  },
}
