import { getPathSegments, isHostOrSubdomainOf, parseUrl } from 'trousse'
import { tender } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, getTenantSubdomain, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type TenderPage =
  | { kind: 'site'; siteUrl: string }
  | { kind: 'discussion'; siteUrl: string; category: string; discussion: string }

const domains = tender.hosts.tenant

const settingsLineRegex = /\bTender = \{[^\n]*/
const settingsRootRegex = /"root":"(?<root>\/[^"]*)"/
const sessionCookieRegex = /^_tender\d*_session$/
const helpRootRegex = /^\/help(?:\/|$)/i
const trailingSlashRegex = /\/$/
// A missing page answers 404 with the stock Rails error page inside the site layout, and a
// made-up category would otherwise get the site's feed.
const errorPageRegex = /<!-- This file lives in public\/404\.html -->/

const feeds = withHintLabels(tender.feeds)

const getSettingsRoot = (content: string | undefined): string | undefined => {
  const settingsLine = content?.match(settingsLineRegex)?.[0]

  return settingsLine?.match(settingsRootRegex)?.groups?.root
}

// Every page head prints the `Tender` settings script, custom domains too.
export const isTenderHtml = (content: string): boolean => {
  return getSettingsRoot(content) !== undefined
}

export const isTenderHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => sessionCookieRegex.test(name))
}

// A site can live under `/help/`, which the settings script names as its root.
const getRoot = (pathname: string, content: string | undefined): string => {
  const root = getSettingsRoot(content)

  if (root) {
    return root.replace(trailingSlashRegex, '')
  }

  if (helpRootRegex.test(pathname)) {
    return '/help'
  }

  return ''
}

export const getTenderPage = (url: string, content: string | undefined): TenderPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  // Asked for anything but `text/html`, a missing page answers a bare line of text without the
  // settings script, and a discussion page answers its own Atom feed.
  if (content && (!isTenderHtml(content) || errorPageRegex.test(content))) {
    return
  }

  if (isHostOrSubdomainOf(url, domains) && !getTenantSubdomain(url, domains)) {
    return
  }

  const root = getRoot(parsedUrl.pathname, content)
  const siteUrl = `${parsedUrl.origin}${root}`
  const base = getPathSegments(siteUrl)
  const match = tender.pages.readUrl(url, { isAnyHost: true, base })

  if (match?.key === 'discussion') {
    const { category, discussion } = match.values

    return { kind: 'discussion', siteUrl, category, discussion }
  }

  return { kind: 'site', siteUrl }
}

export const tenderHandler: PlatformHandler = {
  match: (url, content, headers) => {
    const isHosted = isHostOrSubdomainOf(url, domains)
    const markers = { html: isTenderHtml, headers: isTenderHeaders }

    if (!isHosted && !hasMarker(content, headers, markers)) {
      return false
    }

    return getTenderPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getTenderPage(url, content)

    if (!page) {
      return []
    }

    if (page.kind === 'discussion') {
      const { siteUrl, category, discussion } = page
      const base = getPathSegments(siteUrl)
      const rawValues = tender.pages.readUrl(url, { isAnyHost: true, base })?.rawValues
      const values = { root: siteUrl, category, discussion }

      return [feeds.getFeedEntry('discussion', { values, rawValues })]
    }

    return [
      feeds.getFeedEntry('discussions', { values: { root: page.siteUrl } }),
      feeds.getFeedEntry('comments', { values: { root: page.siteUrl } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
