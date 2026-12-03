import { wikidot } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: forum-posts, forum-threads, site-changes.

export type WikidotUrl =
  | { kind: 'thread'; threadId: string }
  | { kind: 'category'; categoryId: string }
  | { kind: 'site' }

const feeds = withHintLabels(wikidot.feeds)

export const isWikidotHtml = (content: string): boolean => {
  return content.includes('WIKIDOT.page.listeners.editClick()')
}

// A thread page names its thread and a forum category page its category, after any title slug.
export const parseWikidotUrl = (url: string): WikidotUrl | undefined => {
  const page = wikidot.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'thread') {
    return { kind: 'thread', threadId: page.values.threadId }
  }

  if (page?.key === 'category') {
    return { kind: 'category', categoryId: page.values.categoryId }
  }

  if (page?.key === 'site') {
    return { kind: 'site' }
  }
}

export const wikidotHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isWikidotHtml }, url)
  },

  resolve: (url) => {
    const parsed = parseWikidotUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'thread') {
      return [
        page.getFeedEntry('forum-thread', { values: { threadId: parsed.threadId } }),
        page.getFeedEntry('site-changes'),
        page.getFeedEntry('forum-threads'),
        page.getFeedEntry('forum-posts'),
      ]
    }

    if (parsed.kind === 'category') {
      const params = { categoryId: parsed.categoryId }

      return [
        page.getFeedEntry('forum-category-threads', { values: params }),
        page.getFeedEntry('forum-category-posts', { values: params }),
        page.getFeedEntry('site-changes'),
        page.getFeedEntry('forum-threads'),
        page.getFeedEntry('forum-posts'),
      ]
    }

    return [
      page.getFeedEntry('site-changes'),
      page.getFeedEntry('forum-threads'),
      page.getFeedEntry('forum-posts'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
