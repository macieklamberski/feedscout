import { pmwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: group-changes, site-changes.

const feeds = withHintLabels(pmwiki.feeds)

// Every skin template carries the directive comment, and PmWiki prints it into the page.
export const isPmwikiHtml = (content: string): boolean => {
  return content.includes('<!--HTMLHeader-->')
}

export const pmwikiHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isPmwikiHtml })) {
      return false
    }

    return pmwiki.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = pmwiki.pages.readUrl(url, { isAnyHost: true })

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'page') {
      return [
        feeds.getFeedEntry('group-changes', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('group-changes', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('site-changes', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('site-changes', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('site-changes', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('site-changes', { values, rawValues, format: 'atom' }),
    ]
  },
}
