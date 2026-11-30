import { parseUrl } from 'trousse'
import { sakuraBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type SakuraBlogUrl = { kind: 'blog'; hostname: string }

const domains = sakuraBlog.hosts.tenant

const feeds = withHintLabels(sakuraBlog.feeds)

export const parseSakuraBlogUrl = (url: string): SakuraBlogUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !getTenantSubdomain(parsedUrl, domains)) {
    return
  }

  return { kind: 'blog', hostname: parsedUrl.hostname }
}

export const sakuraBlogHandler: PlatformHandler = {
  match: (url) => {
    return parseSakuraBlogUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = sakuraBlog.feeds.forSite(url)
    const labelledPage = feeds.forSite(url)

    if (!parseSakuraBlogUrl(url) || !page || !labelledPage) {
      return []
    }

    // A blog on the classic engine serves index20.rdf and a redesigned one rss.xml, and the page
    // does not say which.
    const classicEntry = labelledPage.getFeedEntry('posts', {}, 'rss')
    const redesignUrl = page.getFeedUrl('posts', {}, 'rss', 'redesign')

    if (!classicEntry || !redesignUrl) {
      return []
    }

    return [
      { ...classicEntry, uri: [classicEntry.uri, redesignUrl].flat() },
      labelledPage.getFeedEntry('posts', {}, 'rdf'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
