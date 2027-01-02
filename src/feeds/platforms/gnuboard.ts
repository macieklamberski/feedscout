import { execOn, parseResolvedUrl } from 'trousse'
import { gnuboard } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

// Gnuboard names each cookie with the md5 of its name, and this is `ck_visit_ip`.
const visitCookieName = '2a0d2363701f23f8a75028924a3af643'

const boardVariableRegex = /var g[45]_bo_table\s*=\s*"(\w+)"/
const installUrlRegex = /var g5_url\s*=\s*"([^"]+)"/

const feeds = withHintLabels(gnuboard.feeds)

export type GnuboardPage = { kind: 'board'; base: Array<string>; board: string }

// The visit counter sets the cookie on the first request of a visitor, whatever the skin.
export const isGnuboardHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes(visitCookieName)
}

// Board pages and short URLs print the board in the page head only when it exists. Other pages
// echo the requested name, and Gnuboard 5 answers a made-up board's feed with HTML. Gnuboard 5
// short URLs such as `/{board}/{post}` name the board nowhere else.
export const getGnuboardPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): GnuboardPage | undefined => {
  const board = execOn(boardVariableRegex, content)?.[1]
  const page = gnuboard.pages.readUrl(url, { isAnyHost: true })

  if (!page || !board) {
    return
  }

  if (page.key === 'boardScript') {
    return
  }

  if (page.key === 'board') {
    if (page.values.board !== board) {
      return
    }

    return { kind: 'board', base: page.values.base ?? [], board }
  }

  const installUrl = installUrlRegex.exec(content ?? '')?.[1]
  const installPath = parseResolvedUrl(readLink(installUrl))?.pathname

  if (!installPath) {
    return
  }

  const installPage = gnuboard.pages.readUrl(url, { isAnyHost: true, base: installPath })

  if (!installPage) {
    return
  }

  return { kind: 'board', base: installPage.values.base ?? [], board }
}

export const gnuboardHandler: PlatformHandler = {
  match: (url, { content, headers, ...context } = {}) => {
    if (!hasMarker(content, headers, { headers: isGnuboardHeaders })) {
      return false
    }

    return getGnuboardPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = getGnuboardPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('board', { values: { base: page.base, board: page.board } })]
  },
}
