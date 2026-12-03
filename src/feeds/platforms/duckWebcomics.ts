import { getPathSegments, isHostOf } from 'trousse'
import { duckWebcomics } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { wordRegex } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type DuckWebcomicsUrl = { kind: 'comic'; comic: string }

const hosts = duckWebcomics.hosts.exact

const feeds = withHintLabels(duckWebcomics.feeds)

export const parseDuckWebcomicsUrl = (url: string): DuckWebcomicsUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [comic] = getPathSegments(url)

  if (!comic || !wordRegex.test(comic)) {
    return
  }

  return { kind: 'comic', comic }
}

export const duckWebcomicsHandler: PlatformHandler = {
  match: (url) => {
    return parseDuckWebcomicsUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = parseDuckWebcomicsUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('comic', { values: { comic: page.comic } })]
  },

  getFeedHint: feeds.getFeedHint,
}
