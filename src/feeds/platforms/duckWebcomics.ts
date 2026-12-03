import { duckWebcomics } from 'feedintel'
import { getPathSegments, isHostOf, isLooseMatch } from 'trousse'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, wordRegex } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type DuckWebcomicsUrl = { kind: 'comic'; comic: string }

const hosts = duckWebcomics.hosts.exact

const feedPathRegex = /^\/(\w+)\/rss\/$/i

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

// The site answers a comic in any case, and its pages link the feed in the comic's own spelling.
const getFeedComic = (content: string | undefined, comic: string): string | undefined => {
  const anchor = findElement(content, (element) => {
    return isLooseMatch(feedPathRegex.exec(element.attribs.href ?? '')?.[1], comic)
  })

  return anchor?.attribs.href?.match(feedPathRegex)?.[1]
}

const getDuckWebcomicsPage = (
  url: string,
  content: string | undefined,
): DuckWebcomicsUrl | undefined => {
  const parsed = parseDuckWebcomicsUrl(url)

  if (!parsed) {
    return
  }

  return { ...parsed, comic: getFeedComic(content, parsed.comic) ?? parsed.comic }
}

export const duckWebcomicsHandler: PlatformHandler = {
  match: (url) => {
    return parseDuckWebcomicsUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getDuckWebcomicsPage(url, content)
    const pageFeeds = feeds.forUrl(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('comic', { comic: page.comic })]
  },

  getFeedHint: feeds.getFeedHint,
}
