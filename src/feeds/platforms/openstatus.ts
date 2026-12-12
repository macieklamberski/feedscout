import { parseUrl } from 'trousse'
import { openstatus } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getMetaContent, isRootOfPage } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: updates.

const feeds = withHintLabels(openstatus.feeds)

// A status page links its summary endpoint and takes its preview image from the hosted service.
export const isOpenstatusPage = (url: string, content: string | undefined): boolean => {
  if (!content) {
    return false
  }

  const previewImage = getMetaContent(content, 'og:image')

  if (previewImage && openstatus.pages.readUrl(previewImage)?.key === 'preview') {
    return true
  }

  const summaryLink = findElement(content, (element) => {
    if (element.name !== 'link' || !element.attribs.href) {
      return false
    }

    const href = parseUrl(element.attribs.href, url)?.href ?? ''

    return openstatus.pages.readUrl(href, { isAnyHost: true })?.key === 'summary'
  })
  const summaryUrl = summaryLink?.attribs.href ? parseUrl(summaryLink.attribs.href, url) : undefined

  if (!summaryUrl) {
    return false
  }

  return isRootOfPage(summaryUrl.origin, url)
}

export const openstatusHandler: PlatformHandler = {
  match: (url, { content } = {}) => {
    return isOpenstatusPage(url, content)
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
