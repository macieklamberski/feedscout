import { parseResolvedUrl } from 'trousse'
import { openstatus } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink, type ReadLinkFn, readPageUrl } from '../../common/utils/links.js'
import { hasRowText, isRootOfPage } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: updates.

const feeds = withHintLabels(openstatus.feeds)

// A status page links its summary endpoint and takes its preview image from the hosted service.
export const isOpenstatusPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): boolean => {
  if (!content) {
    return false
  }

  const previewImage = getMetaLink(content, 'og:image', readLink)

  if (previewImage && openstatus.pages.readUrl(previewImage)?.key === 'preview') {
    return true
  }

  if (!hasRowText(content, readLink, openstatus.pages, 'summary')) {
    return false
  }

  const summaryLink = findElement(content, (element) => {
    if (element.name !== 'link') {
      return false
    }

    const href = readLinkAttribute(element, 'href', readLink) ?? ''

    return openstatus.pages.readUrl(href, { isAnyHost: true })?.key === 'summary'
  })
  const summaryUrl = parseResolvedUrl(readLinkAttribute(summaryLink, 'href', readLink))

  if (!summaryUrl) {
    return false
  }

  return isRootOfPage(summaryUrl.origin, readPageUrl(url, readLink) ?? '')
}

export const openstatusHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content } = context

    return isOpenstatusPage(url, content, getReadLink(url, context))
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('updates', { format: 'rss' }),
      pageFeeds.getFeedEntry('updates', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
