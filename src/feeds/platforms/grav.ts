import { resolveUrl } from 'trousse'
import { grav } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: page.

export type GravUrl = { kind: 'home' } | { kind: 'page'; path: string }

const gravCookieRegex = /^grav-site-[0-9a-f]+$/

const assetTags = ['link', 'script']

const feeds = withHintLabels(grav.feeds)

// `GravCMS` in full, since the value is compared as a prefix and `Grav` matches `Gravity Forms`.
export const isGravHtml = (content: string, url?: string): boolean => {
  if (hasMetaContent(content, 'generator', 'GravCMS')) {
    return true
  }

  const asset = findElement(content, (element) => {
    if (!assetTags.includes(element.name)) {
      return false
    }

    const assetUrl = resolveUrl(element.attribs.href ?? element.attribs.src ?? '', url)

    return grav.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key === 'asset'
  })

  return asset !== undefined
}

export const isGravHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => gravCookieRegex.test(name))
}

// Grav serves `/blog.html` as the `/blog` page, whose feed is `/blog.rss`, and pages a listing
// with a `page:{n}` parameter.
export const parseGravUrl = (url: string): GravUrl | undefined => {
  const page = grav.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  if (page.key !== 'page') {
    return { kind: 'home' }
  }

  return { kind: 'page', path: `/${page.values.path.join('/')}` }
}

export const gravHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isGravHtml, headers: isGravHeaders }, url)) {
      return false
    }

    return parseGravUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseGravUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const path = parsed.kind === 'page' ? parsed.path.slice(1).split('/') : undefined
    const rawValues = grav.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [
      page.getFeedEntry('page', { values: { path }, rawValues, format: 'rss' }),
      page.getFeedEntry('page', { values: { path }, rawValues, format: 'atom' }),
    ]
  },
}
