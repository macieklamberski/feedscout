import { isSubdomainOf } from 'trousse'
import { noticeable } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: label.

export type NoticeableUrl = { kind: 'newspage' } | { kind: 'label'; label: string }

const domains = noticeable.hosts.tenant

const feeds = withHintLabels(noticeable.feeds)

// Every newspage template loads its styles from the Noticeable asset host, custom domains too.
export const isNoticeableHtml = (content: string): boolean => {
  return content.includes('assets.noticeable.news/templates/')
}

// A custom domain reads only with any host allowed, and a noticeable.news host off a newspage
// reads as the platform.
const readNoticeablePage = (url: string) => {
  return noticeable.pages.readUrl(url) ?? noticeable.pages.readUrl(url, { isAnyHost: true })
}

export const parseNoticeableUrl = (url: string): NoticeableUrl | undefined => {
  const page = readNoticeablePage(url)

  if (!page || page.key === 'platform') {
    return
  }

  if (page.key === 'label') {
    return { kind: 'label', label: page.values.label }
  }

  return { kind: 'newspage' }
}

export const noticeableHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!isSubdomainOf(url, domains) && !hasMarker(content, headers, { html: isNoticeableHtml })) {
      return false
    }

    return parseNoticeableUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseNoticeableUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'label') {
      const values = { label: parsed.label }
      const rawValues = readNoticeablePage(url)?.rawValues

      return [
        page.getFeedEntry('label', { values, rawValues, format: 'rss' }),
        page.getFeedEntry('label', { values, rawValues, format: 'atom' }),
        page.getFeedEntry('label', { values, rawValues, format: 'json' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('posts', { format: 'json' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
