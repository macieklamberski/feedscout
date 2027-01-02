import { odoo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(odoo.feeds)

// Odoo 11 and later set both cookies on a first visit to any website page.
export const isOdooHeaders = (headers: Headers): boolean => {
  const cookieNames = getCookieNames(headers)

  return cookieNames.includes('frontend_lang') && cookieNames.includes('session_id')
}

export const odooHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { headers: isOdooHeaders })) {
      return false
    }

    return odoo.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = odoo.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('blog', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'atom',
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
