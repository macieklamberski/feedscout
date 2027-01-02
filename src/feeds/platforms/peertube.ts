import { getOrigin, includesAnyOf, parseResolvedUrl, type ResolvedUrl } from 'trousse'
import { peertube } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, channel-podcast, instance.
// Handler needed for: account.

const feeds = withHintLabels(peertube.feeds)

export const isPeertubeHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-powered-by'), 'peertube')
}

const readPodcastFeedId = (
  href: ResolvedUrl | undefined,
  pageOrigin: string | undefined,
): string | undefined => {
  const feedUrl = parseResolvedUrl(href)

  if (!feedUrl || feedUrl.origin !== pageOrigin) {
    return
  }

  const feed = peertube.feeds.readUrl(feedUrl.href, { isAnyHost: true })

  if (feed?.key !== 'channel-podcast') {
    return
  }

  return feed.values.channelId
}

// The podcast feed takes only the numeric channel id, which the channel page carries in its link
// to that feed. An instance too old to serve the feed links none.
const getPodcastChannelId = (
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const pageOrigin = getOrigin(readLink('/'))
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readPodcastFeedId(readLinkAttribute(element, 'href', readLink), pageOrigin) !== undefined
    )
  })

  return readPodcastFeedId(readLinkAttribute(link, 'href', readLink), pageOrigin)
}

export const peertubeHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { headers: isPeertubeHeaders })) {
      return false
    }

    return peertube.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, context = {}) => {
    const page = peertube.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { rawValues } = page

    if (page.key === 'channel') {
      const params = {
        name: page.values.name,
        channelId: getPodcastChannelId(context.content, getReadLink(url, context)),
      }

      if (!params.channelId) {
        return [
          pageFeeds.getFeedEntry('channel', { values: params, rawValues }),
          pageFeeds.getFeedEntry('instance'),
        ]
      }

      return [
        pageFeeds.getFeedEntry('channel', { values: params, rawValues }),
        pageFeeds.getFeedEntry('channel-podcast', { values: params }),
        pageFeeds.getFeedEntry('instance'),
      ]
    }

    if (page.key === 'account') {
      return [
        pageFeeds.getFeedEntry('account', { values: page.values, rawValues }),
        pageFeeds.getFeedEntry('instance'),
      ]
    }

    return [pageFeeds.getFeedEntry('instance')]
  },
}
