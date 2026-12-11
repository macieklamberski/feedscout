import { edlio } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: news-category.
// Handler needed for: assignments, news.

const feeds = withHintLabels(edlio.feeds)

export type EdlioPage = { kind: 'site'; categoryId?: string } | { kind: 'class'; classId: string }

export const isEdlioHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): boolean => {
  const script = findElement(content, (element) => {
    if (element.name !== 'script') {
      return false
    }

    const scriptUrl = repairAndResolveUrl(element.attribs.src ?? '', url, resolveUrlFn)

    return edlio.pages.readUrl(scriptUrl ?? '', { isAnyHost: true })?.key === 'asset'
  })

  return script !== undefined
}

const readFeedUrl = (
  href: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
) => {
  return edlio.feeds.readUrl(repairAndResolveUrl(href ?? '', url, resolveUrlFn) ?? '', {
    isAnyHost: true,
  })
}

// The news page links its category's feed, which serves only that category's news, so the
// category id is read from that link. A made-up `categoryid` answers 200 with an HTML page.
// A class page links its assignment feed by an anchor only, and the id is taken from the page url
// only when the page links that class's feed.
const getEdlioPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): EdlioPage => {
  const classLink = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      readFeedUrl(element.attribs.href, url, resolveUrlFn)?.key === 'assignments'
    )
  })
  const classFeed = readFeedUrl(classLink?.attribs.href, url, resolveUrlFn)
  const classPage = edlio.pages.readUrl(url, { isAnyHost: true })

  if (
    classFeed?.key === 'assignments' &&
    classPage?.key === 'class' &&
    classPage.values.classId === classFeed.values.classId
  ) {
    return { kind: 'class', classId: classFeed.values.classId }
  }

  const newsLink = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readFeedUrl(element.attribs.href, url, resolveUrlFn)?.key === 'news-category'
    )
  })
  const newsFeed = readFeedUrl(newsLink?.attribs.href, url, resolveUrlFn)

  if (newsFeed?.key !== 'news-category') {
    return { kind: 'site' }
  }

  return { kind: 'site', categoryId: newsFeed.values.categoryId }
}

export const edlioHandler: PlatformHandler = {
  match: (url, content, headers, resolveUrlFn) => {
    return hasMarker(content, headers, { html: isEdlioHtml }, url, resolveUrlFn)
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getEdlioPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // The school's news needs no value from the page, so every page builds it after its own feeds.
    if (page.kind === 'class') {
      return [
        pageFeeds.getFeedEntry('assignments', { values: { classId: page.classId } }),
        pageFeeds.getFeedEntry('news'),
      ]
    }

    if (!page.categoryId) {
      return [pageFeeds.getFeedEntry('news')]
    }

    return [
      pageFeeds.getFeedEntry('news-category', { values: { categoryId: page.categoryId } }),
      pageFeeds.getFeedEntry('news'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
