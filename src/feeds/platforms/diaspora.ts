import { execOn } from 'trousse'
import { diaspora } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

const diasporaIdRegex = /"diaspora_id":"([^"@]+)@/

const feeds = withHintLabels(diaspora.feeds)

export const isDiasporaHtml = (content: string): boolean => {
  return content.includes('Diaspora.Page')
}

export type DiasporaPage = { username: string }

const getDiasporaPage = (url: string, content: string | undefined): DiasporaPage | undefined => {
  // `/public/alice.atom` is the feed, while `/u/` reads the whole segment, which may hold a dot.
  const urlPage = diaspora.pages.readUrl(url, { isAnyHost: true })

  if (!urlPage) {
    return
  }

  // A `/people/{guid}` page is keyed by guid, and the feed by username. The page carries the
  // username in its diaspora ID.
  if (urlPage.key !== 'people') {
    return { username: urlPage.values.username }
  }

  const linkedUsername = execOn(diasporaIdRegex, content)?.[1]

  if (!linkedUsername) {
    return { username: urlPage.values.username }
  }

  // The id is page text, which can hold a `/`, so the table encodes it as one segment.
  return { username: linkedUsername }
}

export const diasporaHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isDiasporaHtml })) {
      return false
    }

    return diaspora.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getDiasporaPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const rawValues = diaspora.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [pageFeeds.getFeedEntry('posts', { values: { username: page.username }, rawValues })]
  },
}
