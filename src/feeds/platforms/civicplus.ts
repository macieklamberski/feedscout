import {
  getOrigin,
  getQueryParam,
  parseBuiltUrl,
  parseResolvedUrl,
  startsWithAnyOf,
  toBuiltUrl,
} from 'trousse'
import { civicplus } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElement, findScriptUrl } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: agenda-center, alert-center, blog, calendar, jobs, media-center, news-flash, pages, photo-gallery, real-estate.

const feeds = withHintLabels(civicplus.feeds)

// The layout scripts sit on the site's own host.
export const isCivicplusHtml = (content: string, readLink: ReadLinkFn): boolean => {
  // The page's own origin, read through the same url hooks as the script.
  const pageOrigin = getOrigin(readLink('/'))
  const scriptUrl = findScriptUrl(content, readLink, (url) => {
    const parsedUrl = parseResolvedUrl(url)

    if (!parsedUrl || parsedUrl.origin !== pageOrigin) {
      return false
    }

    return startsWithAnyOf(parsedUrl.pathname, '/Areas/Layout/Assets/')
  })

  return scriptUrl !== undefined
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
  match: (url, { content, headers, ...context } = {}) => {
    return hasMarker(
      content,
      headers,
      { html: isCivicplusHtml, headers: isCivicplusHeaders },
      getReadLink(url, context),
    )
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
      return (
        getQueryParam(parseBuiltUrl(toBuiltUrl(pageFeeds.getFeedUrl(row.key))), 'ModID') ===
        moduleId
      )
    })

    return [pageFeeds.getFeedEntry(moduleRow?.key ?? 'pages')]
  },
}
