import { execOn, getPathSegments, parseResolvedUrl } from 'trousse'
import { tender } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

export type TenderPage =
  | { kind: 'site'; base: Array<string> }
  | { kind: 'discussion'; base: Array<string>; category: string; discussion: string }

const settingsLineRegex = /\bTender = \{[^\n]*/
const settingsRootRegex = /"root":"(?<root>\/[^"]*)"/
const sessionCookieRegex = /^_tender\d*_session$/
// A missing page answers 404 with the stock Rails error page inside the site layout, and a
// made-up category would otherwise get the site's feed.
const errorPageRegex = /<!-- This file lives in public\/404\.html -->/

const feeds = withHintLabels(tender.feeds)

const getSettingsRoot = (content: string | undefined): string | undefined => {
  const settingsLine = execOn(settingsLineRegex, content)?.[0]

  return execOn(settingsRootRegex, settingsLine)?.groups?.root
}

// Every page head prints the `Tender` settings script, custom domains too.
export const isTenderHtml = (content: string): boolean => {
  return getSettingsRoot(content) !== undefined
}

export const isTenderHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => sessionCookieRegex.test(name))
}

// A site can live under `/help/`, which the settings script names as its root.
const getBase = (url: string, content: string | undefined, readLink: ReadLinkFn): Array<string> => {
  const root = getSettingsRoot(content)

  if (root) {
    return getPathSegments(parseResolvedUrl(readLink(root)) ?? '')
  }

  if (tender.pages.readUrl(url, { isAnyHost: true })?.key === 'help') {
    return ['help']
  }

  return []
}

export const getTenderPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): TenderPage | undefined => {
  // Asked for anything but `text/html`, a missing page answers a bare line of text without the
  // settings script, and a discussion page answers its own Atom feed.
  if (content && (!isTenderHtml(content) || errorPageRegex.test(content))) {
    return
  }

  if (tender.pages.readUrl(url)?.key === 'platform') {
    return
  }

  const base = getBase(url, content, readLink)
  const match = tender.pages.readUrl(url, { isAnyHost: true, base })

  if (match?.key === 'discussion') {
    const { category, discussion } = match.values

    return { kind: 'discussion', base, category, discussion }
  }

  return { kind: 'site', base }
}

export const tenderHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    const markers = { html: isTenderHtml, headers: isTenderHeaders }

    if (!tender.isOwnHost(url) && !hasMarker(content, headers, markers)) {
      return false
    }

    return getTenderPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getTenderPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base } = page

    if (page.kind === 'discussion') {
      const { category, discussion } = page
      const rawValues = tender.pages.readUrl(url, { isAnyHost: true, base })?.rawValues
      const values = { base, category, discussion }

      return [pageFeeds.getFeedEntry('discussion', { values, rawValues })]
    }

    return [
      pageFeeds.getFeedEntry('discussions', { values: { base } }),
      pageFeeds.getFeedEntry('comments', { values: { base } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
