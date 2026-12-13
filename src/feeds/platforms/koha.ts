import { koha } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, search.
// Handler needed for: list, news.

const ownFeeds = withHintLabels(koha.feeds)

type KohaQuery = Record<string, string | Array<string>>

export type KohaUrl =
  | { kind: 'search'; base: Array<string>; query: KohaQuery }
  | { kind: 'list'; base: Array<string>; shelfNumber: string }
  | { kind: 'comments'; base: Array<string> }
  | { kind: 'opac'; base: Array<string> }

// Every OPAC theme loads its assets from the install's `/opac-tmpl/` directory.
export const isKohaHtml = (content: string): boolean => {
  return content.includes('/opac-tmpl/')
}

// Every OPAC page is a script under /cgi-bin/koha/, as opac-main.pl or opac-detail.pl.
export const parseKohaUrl = (url: string): KohaUrl | undefined => {
  const page = koha.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const base = page.values.base ?? []

  // The feed link Koha prints drops the page's paging and sort for the newest acquisitions.
  if (page.key === 'search') {
    return { kind: 'search', base, query: page.values.query ?? {} }
  }

  if (page.key === 'list') {
    return { kind: 'list', base, shelfNumber: page.values.shelfNumber }
  }

  if (page.key === 'comments') {
    return { kind: 'comments', base }
  }

  return { kind: 'opac', base }
}

export const kohaHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isKohaHtml }, url)) {
      return false
    }

    return parseKohaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseKohaUrl(url)
    const page = ownFeeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const { base } = parsed
    const rawValues = koha.pages.readUrl(url, { isAnyHost: true })?.rawValues

    // The library's news feed needs no value from the page, so every page builds it after its own
    // feeds.
    if (parsed.kind === 'search') {
      // Koha 18.05 and older serve the search feed only as `format=rss2`.
      return [
        page.getFeedSpellings('search', { values: { base, query: parsed.query }, rawValues }),
        page.getFeedEntry('news', { values: { base } }),
      ]
    }

    if (parsed.kind === 'list') {
      return [
        page.getFeedEntry('list', { values: { base, shelfNumber: parsed.shelfNumber } }),
        page.getFeedEntry('news', { values: { base } }),
      ]
    }

    if (parsed.kind === 'comments') {
      return [
        page.getFeedEntry('comments', { values: { base } }),
        page.getFeedEntry('news', { values: { base } }),
      ]
    }

    return [page.getFeedEntry('news', { values: { base } })]
  },

  getFeedHint: ownFeeds.getFeedHint,
}
