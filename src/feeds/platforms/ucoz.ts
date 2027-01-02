import { ucoz } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: forum, forum-section, load, publ.
// Handler needed for: news.

type UcozModule = Exclude<Parameters<typeof ucoz.feeds.getFeedEntry>[0], 'forum-section'>

export type UcozUrl =
  | { kind: 'home' }
  | { kind: 'module'; module: UcozModule }
  | { kind: 'forumSection'; sectionId: string }

// uCoz names its cookie `{cluster}{site}uCoz` after the site's system subdomain, custom domains
// too, where the cluster is a digit or, on narod.ru, a letter.
const cookieNameRegex = /^[\da-z][\w-]*uCoz$/

const feeds = withHintLabels(ucoz.feeds)

export const isUcozHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => cookieNameRegex.test(name))
}

export const parseUcozUrl = (url: string): UcozUrl | undefined => {
  const page = ucoz.pages.readUrl(url, { isAnyHost: true })

  // uCoz's own pages are no site.
  if (!page || page.key === 'platform') {
    return
  }

  if (page.key === 'forum-section') {
    return { kind: 'forumSection', sectionId: page.values.sectionId }
  }

  const feed = ucoz.feeds.rows.find((row) => row.key === page.key)

  // Building a key the feed table does not hold throws, so a page without a feed reads as the home.
  if (!feed || feed.key === 'forum-section') {
    return { kind: 'home' }
  }

  return { kind: 'module', module: feed.key }
}

export const ucozHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (
      ucoz.pages.readUrl(url)?.key !== 'site' &&
      !hasMarker(content, headers, { headers: isUcozHeaders })
    ) {
      return false
    }

    return parseUcozUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseUcozUrl(url)

    if (!parsed) {
      return []
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // Every site runs the news module, so every page builds its feed after its own feeds, and the
    // home page lists its news.
    if (parsed.kind === 'forumSection') {
      return [
        pageFeeds.getFeedEntry('forum-section', { values: { sectionId: parsed.sectionId } }),
        pageFeeds.getFeedEntry('forum'),
        pageFeeds.getFeedEntry('news'),
      ]
    }

    if (parsed.kind === 'module' && parsed.module !== 'news') {
      return [pageFeeds.getFeedEntry(parsed.module), pageFeeds.getFeedEntry('news')]
    }

    return [pageFeeds.getFeedEntry('news')]
  },

  getFeedHint: feeds.getFeedHint,
}
