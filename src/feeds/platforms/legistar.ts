import { anyWordMatchesAnyOf, getOrigin } from 'trousse'
import { legistar } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils/feeds.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElements, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type LegistarPage = { kind: 'legislation' | 'meeting'; feedUrl: string }

// Legistar's load balancer sets this cookie on every page, on a client's custom domain too.
const cookieName = 'BIGipServerinsite.legistar.com_443'

const feeds = withHintLabels(legistar.feeds)

// Every page loads the share widget under Legistar's own account, on a custom domain too.
export const isLegistarHtml = (content: string): boolean => {
  return content.includes('addthis_widget.js#username=legistarinsite')
}

export const isLegistarHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes(cookieName)
}

// The page link writes the feed's parameters in its own order, beside others such as `Title`. The
// feed table reads a GUID in any case, so both links are compared as it reads them.
const isSameFeed = (href: string, feedUrl: string): boolean => {
  const linked = legistar.feeds.readUrl(href, { isAnyHost: true })
  const built = legistar.feeds.readUrl(feedUrl, { isAnyHost: true })

  if (!linked || linked.key !== built?.key || getOrigin(href) !== getOrigin(feedUrl)) {
    return false
  }

  return linked.values.id === built.values.id && linked.values.guid === built.values.guid
}

// A meeting page's alternate link appends a `Title` the page URL does not carry, so the feed is
// spelled as the page links it when the page names the same feed, and from the page URL otherwise.
const getFeedUrl = (content: string | undefined, feedUrl: string, readLink: ReadLinkFn): string => {
  if (!content) {
    return feedUrl
  }

  const links = findElements(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate'])
  })

  // The built feed goes through the same url hooks as the links it is compared with.
  const readFeedUrl = readLink(feedUrl) ?? feedUrl

  for (const link of links) {
    const href = readLinkAttribute(link, 'href', readLink)

    if (href && isSameFeed(href, readFeedUrl)) {
      return href
    }
  }

  return feedUrl
}

export const getLegistarPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): LegistarPage | undefined => {
  // Feed.ashx answers 410 to an id without its own GUID, so a record is read only with both.
  const page = legistar.pages.readUrl(url, { isAnyHost: true })
  const pageFeeds = feeds.forSite(url)

  if (!page || !pageFeeds) {
    return
  }

  if (page.key === 'legislation') {
    const feedUrl = pageFeeds.getFeedUrl('legislation', {
      values: page.values,
      rawValues: page.rawValues,
    })

    if (!feedUrl) {
      return
    }

    return { kind: 'legislation', feedUrl: getFeedUrl(content, feedUrl, readLink) }
  }

  const feedUrl = pageFeeds.getFeedUrl('meeting', {
    values: page.values,
    rawValues: page.rawValues,
  })

  if (!feedUrl) {
    return
  }

  return { kind: 'meeting', feedUrl: getFeedUrl(content, feedUrl, readLink) }
}

export const legistarHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (
      !legistar.isOwnHost(url) &&
      !hasMarker(content, headers, { html: isLegistarHtml, headers: isLegistarHeaders })
    ) {
      return false
    }

    return legistar.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getLegistarPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    if (page.kind === 'legislation') {
      return [{ uri: page.feedUrl, hint: composeHint('legistar:legislation') }]
    }

    return [{ uri: page.feedUrl, hint: composeHint('legistar:meeting') }]
  },

  getFeedHint: feeds.getFeedHint,
}
