import { getQueryParam, parseUrl, startsWithAnyOf } from 'trousse'
import { civicplus } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: agenda-center, alert-center, blog, calendar, jobs, media-center, news-flash, pages, photo-gallery, real-estate.

const feeds = withHintLabels(civicplus.feeds)

export const isCivicplusHtml = (content: string): boolean => {
  const script = findElement(content, (element) => {
    return (
      element.name === 'script' && startsWithAnyOf(element.attribs.src, '/Areas/Layout/Assets/')
    )
  })

  return script !== undefined
}

export const isCivicplusHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('CP_IsMobile')
}

// CivicPlus numbers its modules. A module page prints its number in a hidden `pageModuleID` input,
// left empty on the home page and on content pages.
const getModuleId = (content: string | undefined): string | undefined => {
  const input = findElement(content, (element) => {
    return element.name === 'input' && element.attribs.id === 'pageModuleID'
  })

  return input?.attribs.value
}

export const civicplusHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isCivicplusHtml, headers: isCivicplusHeaders }, url)
  },

  resolve: (url, { content } = {}) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // A module's feed carries the module number as `ModID`. A number with no feed answers 200 with
    // an empty body, so a module the table lacks gets the site-wide Pages feed.
    const moduleId = getModuleId(content)
    const moduleRow = civicplus.feeds.rows.find((row) => {
      return getQueryParam(parseUrl(pageFeeds.getFeedUrl(row.key)), 'ModID') === moduleId
    })

    return [pageFeeds.getFeedEntry(moduleRow?.key ?? 'pages')]
  },
}
