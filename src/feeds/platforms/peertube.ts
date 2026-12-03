import { includesAnyOf, parseUrl } from 'trousse'
import { peertube } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, channel-podcast, instance.
// Handler needed for: account.

export type PeertubeUrl = { kind: 'channel' | 'account'; name: string } | { kind: 'instance' }

const feeds = withHintLabels(peertube.feeds)

export const isPeertubeHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-powered-by'), 'peertube')
}

const readPodcastFeedId = (href: string | undefined, parsedUrl: URL): string | undefined => {
  const feedUrl = parseUrl(href, parsedUrl)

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
const getPodcastChannelId = (parsedUrl: URL, content: string | undefined): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' && readPodcastFeedId(element.attribs.href, parsedUrl) !== undefined
    )
  })

  return readPodcastFeedId(link?.attribs.href, parsedUrl)
}

export const parsePeertubeUrl = (url: string): PeertubeUrl | undefined => {
  const page = peertube.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  if (page.key === 'channel' || page.key === 'account') {
    return { kind: page.key, name: page.values.name }
  }

  return { kind: 'instance' }
}

export const peertubeHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isPeertubeHeaders }, url)) {
      return false
    }

    return parsePeertubeUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const parsedUrl = parseUrl(url)
    const parsed = parsePeertubeUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsedUrl || !parsed || !pageFeeds) {
      return []
    }

    const rawValues = peertube.pages.readUrl(url, { isAnyHost: true })?.rawValues

    if (parsed.kind === 'channel') {
      const params = {
        name: parsed.name,
        channelId: getPodcastChannelId(parsedUrl, content),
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

    if (parsed.kind === 'account') {
      return [
        pageFeeds.getFeedEntry('account', { values: { name: parsed.name }, rawValues }),
        pageFeeds.getFeedEntry('instance'),
      ]
    }

    return [pageFeeds.getFeedEntry('instance')]
  },
}
