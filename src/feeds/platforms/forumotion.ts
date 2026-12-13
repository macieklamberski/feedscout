import { isPlainObject, isString } from 'trousse'
import { forumotion } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getJsonLd, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: latest-topics.
// Handler needed for: forum.

export type ForumotionPage =
  | { kind: 'forum'; forumId: string }
  | { kind: 'topic'; forumId: string }
  | { kind: 'home' }

const feeds = withHintLabels(forumotion.feeds)

// Core prints the `_userdata` script in every page head, on every template and domain.
export const isForumotionHtml = (content: string): boolean => {
  return content.includes('_userdata["session_logged_in"]')
}

const getBreadcrumbUrls = (
  url: string,
  content: string,
  resolveUrlFn?: ResolveUrlFn,
): Array<string> => {
  const urls: Array<string> = []
  const readLink = createReadLink(url, resolveUrlFn)

  for (const data of getJsonLd(content)) {
    if (!isPlainObject(data) || data['@type'] !== 'BreadcrumbList') {
      continue
    }

    if (!Array.isArray(data.itemListElement)) {
      continue
    }

    for (const element of data.itemListElement) {
      const itemId = element?.item?.['@id']
      const itemUrl = isString(itemId) ? readLink(itemId) : undefined

      if (itemUrl) {
        urls.push(itemUrl)
      }
    }
  }

  return urls
}

// Forumotion answers a forum id that does not exist with the site-wide feed, and its page with
// a canonical link naming that id. Only the breadcrumb leaves the made-up forum out.
export const getForumotionPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): ForumotionPage => {
  if (!content) {
    return { kind: 'home' }
  }

  const urls = getBreadcrumbUrls(url, content, resolveUrlFn)
  const lastPage = forumotion.pages.readUrl(urls.at(-1) ?? '', { isAnyHost: true })

  if (lastPage?.key === 'forum') {
    return { kind: 'forum', forumId: lastPage.values.forumId }
  }

  const parentPage = forumotion.pages.readUrl(urls.at(-2) ?? '', { isAnyHost: true })

  if (lastPage?.key === 'topic' && parentPage?.key === 'forum') {
    return { kind: 'topic', forumId: parentPage.values.forumId }
  }

  return { kind: 'home' }
}

export const forumotionHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    const pageKey = forumotion.pages.readUrl(url)?.key

    if (pageKey) {
      return pageKey === 'board'
    }

    return hasMarker(content, headers, { html: isForumotionHtml }, url)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getForumotionPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // Forumotion serves no topic feed and ignores `?t=`, so a topic page gets its forum's feed.
    if (page.kind === 'forum' || page.kind === 'topic') {
      const params = { forumId: page.forumId }

      return [
        pageFeeds.getFeedEntry('forum', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('forum', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('latest-topics', { format: 'rss' }),
        pageFeeds.getFeedEntry('latest-topics', { format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('latest-topics', { format: 'rss' }),
      pageFeeds.getFeedEntry('latest-topics', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
