import { getOrigin, getPathSegments } from 'trousse'
import { powerpress } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const playerFunction = 'powerpress_pinw'

// Each episode's play-in-new-window link calls the player function with the player URL.
const pinwCallRegex = /powerpress_pinw\('(?<playerUrl>[^']*)'/

const feeds = withHintLabels(powerpress.feeds)

export const isPowerpressHtml = (content: string): boolean => {
  return content.includes(playerFunction)
}

export type PowerpressPage = { kind: 'site'; base: Array<string> }

// A play-in-new-window link names the site root only on the page's own host, under a root that
// holds the page.
const getPinwBase = (url: string, content: string | undefined): Array<string> | undefined => {
  const playerUrl = content?.match(pinwCallRegex)?.groups?.playerUrl ?? ''
  const player = powerpress.pages.readUrl(playerUrl, { isAnyHost: true })

  if (player?.key !== 'player' || getOrigin(playerUrl) !== getOrigin(url)) {
    return
  }

  const rawBase = player.rawValues?.base
  const basePath = (Array.isArray(rawBase) ? rawBase : []).map((segment) => `${segment}/`).join('')

  if (!`${getPathSegments(url).join('/')}/`.startsWith(basePath)) {
    return
  }

  return player.values.base ?? []
}

export const getPowerpressPage = (
  url: string,
  content: string | undefined,
): PowerpressPage | undefined => {
  if (!getOrigin(url)) {
    return
  }

  return { kind: 'site', base: getPinwBase(url, content) ?? [] }
}

export const powerpressHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isPowerpressHtml }, url)
  },

  resolve: (url, { content } = {}) => {
    const page = getPowerpressPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('podcast', { values: { base: page.base } })]
  },
}
