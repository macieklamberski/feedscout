import { getOrigin, parseResolvedUrl } from 'trousse'
import { shinobi } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(shinobi.feeds)

// Every blog page prints the Ninja Blog banner, whose logo loads from the blog's own host.
export const isShinobiHtml = (
  content: string,
  url: string,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): boolean => {
  if (!hasRowText(content, readLink, shinobi.pages, 'banner')) {
    return false
  }

  const pageOrigin = getOrigin(readLink('/'))
  const logo = findElement(content, (element) => {
    const src = parseResolvedUrl(readLinkAttribute(element, 'src', readLink))

    return (
      element.name === 'img' &&
      getOrigin(src) === pageOrigin &&
      shinobi.pages.readUrl(src?.href ?? '', { isAnyHost: true })?.key === 'banner'
    )
  })

  return logo !== undefined
}

export const shinobiHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    // Ninja Blog serves its blogs as subdomains of 101 domains. Only its branded one is listed, and
    // a blog on any other is known by the banner its pages print.
    if (!shinobi.isOwnHost(url)) {
      const readLink = getReadLink(url, context)
      const markers = { html: (page: string) => isShinobiHtml(page, url, readLink) }

      return hasMarker(content, headers, markers)
    }

    return shinobi.pages.readUrl(url)?.key === 'blog'
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!page || (shinobi.isOwnHost(url) && shinobi.pages.readUrl(url)?.key !== 'blog')) {
      return []
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
