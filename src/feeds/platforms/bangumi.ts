import { isHostOf, parseUrl } from 'trousse'
import { bangumi } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog, collections.
// Handler needed for: timeline.

export type BangumiUrl = { kind: 'user'; username: string } | { kind: 'home' }

// chii.in serves the same site, but answers a plain fetch of its feeds with a Cloudflare challenge,
// so its pages get the bgm.tv feeds.
const challengedHosts = ['chii.in']
const hosts = bangumi.hosts.exact

const userRegex = /^\/user\/([^/]+)/i

const feeds = withHintLabels(bangumi.feeds)

export const parseBangumiUrl = (url: string): BangumiUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !isHostOf(parsedUrl, hosts)) {
    return
  }

  const username = parsedUrl.pathname.match(userRegex)?.[1]

  if (!username) {
    return { kind: 'home' }
  }

  return { kind: 'user', username }
}

export const bangumiHandler: PlatformHandler = {
  match: (url) => {
    return parseBangumiUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBangumiUrl(url)
    const pageFeeds = feeds.forSite(isHostOf(url, challengedHosts) ? 'https://bgm.tv/' : url)

    if (!parsed || !pageFeeds) {
      return []
    }

    if (parsed.kind === 'user') {
      return [
        pageFeeds.getFeedEntry('collections', { values: { username: parsed.username } }),
        pageFeeds.getFeedEntry('timeline', { values: { username: parsed.username } }),
      ]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
