import { getOrigin, parseUrl } from 'trousse'
import { powerpress } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const playerFunction = 'powerpress_pinw'

// Each episode's play-in-new-window link calls the player function with the player URL.
const pinwCallRegex = /powerpress_pinw\('(?<playerUrl>[^']*)'/
const trailingSlashRegex = /\/$/

const feeds = withHintLabels(powerpress.feeds)

export const isPowerpressHtml = (content: string): boolean => {
  return content.includes(playerFunction)
}

export type PowerpressPage = { kind: 'site'; homeUrl: string }

// A play-in-new-window link names the site root only on the page's own host, under a root that
// holds the page.
const getPinwHomeUrl = (url: string, content: string | undefined): string | undefined => {
  const playerUrl = content?.match(pinwCallRegex)?.groups?.playerUrl ?? ''
  const parsedPlayerUrl = parseUrl(playerUrl)
  const parsedUrl = parseUrl(url)

  if (powerpress.pages.readUrl(playerUrl, { isAnyHost: true })?.key !== 'player') {
    return
  }

  if (!parsedPlayerUrl || !parsedUrl || parsedPlayerUrl.origin !== parsedUrl.origin) {
    return
  }

  const homePath = parsedPlayerUrl.pathname.replace(trailingSlashRegex, '')

  if (!`${parsedUrl.pathname}/`.startsWith(`${homePath}/`)) {
    return
  }

  // The player shares the page origin, checked above.
  return `${parsedUrl.origin}${homePath}`
}

export const getPowerpressPage = (
  url: string,
  content: string | undefined,
): PowerpressPage | undefined => {
  const homeUrl = getPinwHomeUrl(url, content) ?? getOrigin(url)

  if (!homeUrl) {
    return
  }

  return { kind: 'site', homeUrl }
}

export const powerpressHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isPowerpressHtml }, url)
  },

  resolve: (url, content) => {
    const page = getPowerpressPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('podcast', { values: { root: page.homeUrl } })]
  },
}
