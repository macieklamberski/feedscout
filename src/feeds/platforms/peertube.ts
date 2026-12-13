import { includesAnyOf, parseUrl } from 'trousse'
import { peertube } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  findElement,
  getReadLink,
  hasMarker,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, channel-podcast, instance.
// Handler needed for: account.

const feeds = withHintLabels(peertube.feeds)

export const isPeertubeHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-powered-by'), 'peertube')
}

const readPodcastFeedId = (href: string | undefined, parsedUrl: URL): string | undefined => {
  const feedUrl = parseUrl(href)

  if (feedUrl?.origin !== parsedUrl.origin) {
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
  parsedUrl: URL,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readPodcastFeedId(readLinkAttribute(element, 'href', readLink), parsedUrl) !== undefined
    )
  })

  return readPodcastFeedId(readLinkAttribute(link, 'href', readLink), parsedUrl)
}

export const peertubeHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { headers: isPeertubeHeaders })) {
      return false
    }

    return peertube.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, context = {}) => {
    const parsedUrl = parseUrl(url)
    const page = peertube.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!parsedUrl || !page || !pageFeeds) {
      return []
    }

    const { rawValues } = page

    if (page.key === 'channel') {
      const params = {
        name: page.values.name,
        channelId: getPodcastChannelId(parsedUrl, context.content, getReadLink(url, context)),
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
