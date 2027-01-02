import { zenfolio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog, featured, recent.

export type ZenfolioUrl = { kind: 'site' }

const feeds = withHintLabels(zenfolio.feeds)

export const isZenfolioHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  if (!hasRowText(content, readLink, zenfolio.pages, 'asset')) {
    return false
  }

  const stylesheet = findElement(content, (element) => {
    const href = readLinkAttribute(element, 'href', readLink)

    return element.name === 'link' && zenfolio.pages.readUrl(href ?? '')?.key === 'asset'
  })

  return stylesheet !== undefined
}

export const isZenfolioHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('zf_5y_visitor')
}

// The apex and the service subdomains of zenfolio.com run Zenfolio itself, not a photographer's
// site. Every other host belongs to one photographer, so every page leads to the site's feeds.
export const parseZenfolioUrl = (url: string): ZenfolioUrl | undefined => {
  if (zenfolio.pages.readUrl(url)?.key === 'platform') {
    return
  }

  return { kind: 'site' }
}

export const zenfolioHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    const hasZenfolioMarker = hasMarker(
      content,
      headers,
      {
        html: isZenfolioHtml,
        headers: isZenfolioHeaders,
      },
      getReadLink(url, context),
    )

    if (!zenfolio.isOwnHost(url) && !hasZenfolioMarker) {
      return false
    }

    return parseZenfolioUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseZenfolioUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    return [
      page.getFeedEntry('recent', { format: 'rss' }),
      page.getFeedEntry('recent', { format: 'atom' }),
      page.getFeedEntry('featured', { format: 'rss' }),
      page.getFeedEntry('featured', { format: 'atom' }),
      page.getFeedEntry('blog', { format: 'rss' }),
      page.getFeedEntry('blog', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
