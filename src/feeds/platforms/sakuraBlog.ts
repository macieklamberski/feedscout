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
    const page = feeds.forSite(url)

    if (!parseSakuraBlogUrl(url) || !page) {
      return []
    }

    // A blog on the classic engine serves index20.rdf and a redesigned one rss.xml, and the page
    // does not say which.
    const classicUrl = page.getFeedUrl('posts', {}, 'rss')
    const redesignUrl = page.getFeedUrl('posts', {}, 'rss', 'redesign')
    const hint = classicUrl ? feeds.getFeedHint(classicUrl) : undefined

    if (!classicUrl || !redesignUrl || !hint) {
      return []
    }

    return [{ uri: [classicUrl, redesignUrl], hint }, page.getFeedEntry('posts', {}, 'rdf')]
  },

  getFeedHint: feeds.getFeedHint,
}
