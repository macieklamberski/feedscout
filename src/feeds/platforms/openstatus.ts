import { parseUrl } from 'trousse'
import { openstatus } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findElement,
  getMetaLink,
  isRootOfPage,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: updates.

const feeds = withHintLabels(openstatus.feeds)

// A status page links its summary endpoint and takes its preview image from the hosted service.
export const isOpenstatusPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): boolean => {
  if (!content) {
    return false
  }

  const readLink = createReadLink(url, resolveUrlFn)
  const previewImage = getMetaLink(content, 'og:image', readLink)

  if (previewImage && openstatus.pages.readUrl(previewImage)?.key === 'preview') {
    return true
  }

  const summaryLink = findElement(content, (element) => {
    if (element.name !== 'link') {
      return false
    }

    const href = readLinkAttribute(element, 'href', readLink) ?? ''

    return openstatus.pages.readUrl(href, { isAnyHost: true })?.key === 'summary'
  })
  const summaryUrl = parseUrl(readLinkAttribute(summaryLink, 'href', readLink))

  if (!summaryUrl) {
    return false
  }

  return isRootOfPage(summaryUrl.origin, url)
}

export const openstatusHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return isOpenstatusPage(url, content, resolveUrlFn)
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
