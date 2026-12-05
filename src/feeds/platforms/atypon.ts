import { isHostOf, parseUrl } from 'trousse'
import { atypon } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, bot wall.

export type AtyponUrl = { kind: 'journal'; code: string; isWiley: boolean }

const hosts = atypon.hosts.exact
const mostCitedHosts = ['onlinelibrary.wiley.com']

const journalRegex = /^\/(?:toc|journals?|loi|home)\/(\w+)(?:\/|$)/i

const feeds = withHintLabels(atypon.feeds)

export const parseAtyponUrl = (url: string): AtyponUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (!isHostOf(parsedUrl, hosts)) {
    return
  }

  const { pathname } = parsedUrl
  const code = pathname.match(journalRegex)?.[1]

  if (!code) {
    return
  }

  return { kind: 'journal', code, isWiley: isHostOf(url, mostCitedHosts) }
}

export const atyponHandler: PlatformHandler = {
  match: (url) => {
    return parseAtyponUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseAtyponUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.isWiley) {
      return [
        page.getFeedEntry('journal', { values: { code: parsed.code }, format: 'rss' }),
        page.getFeedEntry('ahead-of-print', { values: { code: parsed.code }, format: 'rdf' }),
        page.getFeedEntry('most-cited', { values: { code: parsed.code }, format: 'rss' }),
      ]
    }

    return [
      page.getFeedEntry('journal', { values: { code: parsed.code }, format: 'rdf' }),
      page.getFeedEntry('ahead-of-print', { values: { code: parsed.code }, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
