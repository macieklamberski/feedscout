import { isPresent } from 'trousse'
import { bubblelife } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElements, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: library, news-alerts, posts.

export type BubblelifePage = {
  kind: 'community' | 'library'
  feedId: string
  alertId?: string
}

const feeds = withHintLabels(bubblelife.feeds)

export const getBubblelifePage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): BubblelifePage | undefined => {
  const page = bubblelife.pages.readUrl(url)

  if (!page || !content) {
    return
  }

  const kind = page.key === 'community' ? 'community' : 'library'
  const readLink = createReadLink(url, resolveUrlFn)
  const anchorUrls = findElements(content, (element) => element.name === 'a')
    .map((anchor) => readLinkAttribute(anchor, 'href', readLink))
    .filter(isPresent)

  // The rssinfo page links the feeds themselves, its "All Posts" feed first and its "Flash News
  // Alerts" feed beside it. Topic feeds read as their own key and are left out.
  const feedLinks = anchorUrls.map((anchorUrl) => bubblelife.feeds.readUrl(anchorUrl))
  const feedId = feedLinks.find((feed) => feed?.key === 'library')?.values.id

  if (feedId) {
    const alertId = feedLinks.find((feed) => feed?.key === 'news-alerts')?.values.id

    return { kind, feedId, alertId }
  }

  const pageLinks = anchorUrls.map((anchorUrl) => bubblelife.pages.readUrl(anchorUrl))
  const libraryId = page.key === 'community' ? undefined : page.values.id

  // A made-up library id answers 200 with the community's About page, whose footer RSS link
  // then names the community instead, so the id counts only when the footer names it.
  const rssinfoLink = pageLinks.find((link) => {
    return (
      link?.key === 'library-rssinfo' &&
      link.values.community === page.values.community &&
      link.values.id === libraryId
    )
  })

  if (libraryId && rssinfoLink) {
    return { kind: 'library', feedId: libraryId }
  }

  // The page's alternate link has no href, so the id is read from the community's first library
  // link, which is its "All Posts" feed. A city news community links no library of its own.
  const libraryLink = pageLinks.find((link) => {
    return link?.key !== 'community' && link?.values.community === page.values.community
  })

  if (!libraryLink || libraryLink.key === 'community') {
    return
  }

  return { kind: 'community', feedId: libraryLink.values.id }
}

export const bubblelifeHandler: PlatformHandler = {
  match: (url) => {
    return bubblelife.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getBubblelifePage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const params = { id: page.feedId }
    const alertParams = { id: page.alertId }

    if (page.kind === 'library' && page.alertId) {
      return [
        pageFeeds.getFeedEntry('library', { values: params }),
        pageFeeds.getFeedEntry('news-alerts', { values: alertParams }),
      ]
    }

    if (page.kind === 'library') {
      return [pageFeeds.getFeedEntry('library', { values: params })]
    }

    if (page.alertId) {
      return [
        pageFeeds.getFeedEntry('posts', { values: params }),
        pageFeeds.getFeedEntry('news-alerts', { values: alertParams }),
      ]
    }

    return [pageFeeds.getFeedEntry('posts', { values: params })]
  },

  getFeedHint: feeds.getFeedHint,
}
