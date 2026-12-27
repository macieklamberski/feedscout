import { execOn, getOrigin, getPathSegments } from 'trousse'
import { powerpress } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, hasMarker, type ReadLinkFn, readPageUrl } from '../../common/utils.js'
import { withDeclaredFeeds } from '../links.js'

// Discoverability: Discoverable without handler.

// Each episode's play-in-new-window link calls the player function with the player URL.
const pinwCallRegex = /powerpress_pinw\('(?<playerUrl>[^']*)'/

const feeds = withHintLabels(powerpress.feeds)

export const isPowerpressHtml = (content: string): boolean => {
  return content.includes('powerpress_pinw')
}

export type PowerpressPage = { kind: 'site'; base: Array<string> }

// A play-in-new-window link names the site root only on the page's own host, under a root that
// holds the page.
const getPinwBase = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): Array<string> | undefined => {
  const playerHref = execOn(pinwCallRegex, content)?.groups?.playerUrl
  const playerUrl = readLink(playerHref) ?? ''
  const player = powerpress.pages.readUrl(playerUrl, { isAnyHost: true })
  const pageUrl = readPageUrl(url, readLink) ?? ''

  if (player?.key !== 'player' || getOrigin(playerUrl) !== getOrigin(pageUrl)) {
    return
  }

  const rawBase = player.rawValues?.base
  const basePath = (Array.isArray(rawBase) ? rawBase : []).map((segment) => `${segment}/`).join('')

  if (!`${getPathSegments(pageUrl).join('/')}/`.startsWith(basePath)) {
    return
  }

  return player.values.base ?? []
}

export const getPowerpressPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): PowerpressPage => {
  return { kind: 'site', base: getPinwBase(url, content, readLink) ?? [] }
}

export const powerpressHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isPowerpressHtml })
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const readLink = getReadLink(url, context)
    const page = getPowerpressPage(url, content, readLink)
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return withDeclaredFeeds(
      [pageFeeds.getFeedEntry('podcast', { values: { base: page.base } })],
      content,
      readLink,
    )
  },
}
