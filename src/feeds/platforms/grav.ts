import { grav } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findElement,
  getCookieNames,
  hasMarker,
  hasMetaContent,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: page.

const gravCookieRegex = /^grav-site-[0-9a-f]+$/

const assetTags = ['link', 'script']

const feeds = withHintLabels(grav.feeds)

// `GravCMS` in full, since the value is compared as a prefix and `Grav` matches `Gravity Forms`.
export const isGravHtml = (content: string, url?: string, resolveUrlFn?: ResolveUrlFn): boolean => {
  if (hasMetaContent(content, 'generator', 'GravCMS')) {
    return true
  }

  const readLink = createReadLink(url, resolveUrlFn)
  const asset = findElement(content, (element) => {
    if (!assetTags.includes(element.name)) {
      return false
    }

    const assetUrl =
      readLinkAttribute(element, 'href', readLink) ?? readLinkAttribute(element, 'src', readLink)

    return grav.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key === 'asset'
  })

  return asset !== undefined
}

export const isGravHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => gravCookieRegex.test(name))
}

export const gravHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    const markers = { html: isGravHtml, headers: isGravHeaders }

    if (!hasMarker(content, headers, markers, url, resolveUrlFn)) {
      return false
    }

    return grav.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = grav.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // Grav serves `/blog.html` as the `/blog` page, whose feed is `/blog.rss`, and pages a listing
    // with a `page:{n}` parameter.
    if (page.key === 'page') {
      const { values, rawValues } = page

      return [
        pageFeeds.getFeedEntry('page', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('page', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('page', { format: 'rss' }),
      pageFeeds.getFeedEntry('page', { format: 'atom' }),
    ]
  },
}
