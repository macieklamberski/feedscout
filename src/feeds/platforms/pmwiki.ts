import { getOrigin, getPathSegments, getQueryParam, parseUrl } from 'trousse'
import { pmwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: group-changes, site-changes.

export type PmwikiUrl =
  | { kind: 'page'; scriptPath: string; group: string }
  | { kind: 'home'; scriptPath: string }

// PmWiki names a group with a leading capital, so the first such segment ends the script path.
const groupRegex = /^\p{Lu}[\p{L}\d_]*(?:-[\p{L}\d_]+)*$/u
const pageNameSeparatorRegex = /[./]/

const feeds = withHintLabels(pmwiki.feeds)

// Every skin template carries the directive comment, and PmWiki prints it into the page.
export const isPmwikiHtml = (content: string): boolean => {
  return content.includes('<!--HTMLHeader-->')
}

export const parsePmwikiUrl = (url: string): PmwikiUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const pageName = getQueryParam(parsedUrl.searchParams, 'n')
  const [nameGroup] = pageName?.split(pageNameSeparatorRegex) ?? []

  if (nameGroup) {
    return { kind: 'page', scriptPath: parsedUrl.pathname, group: nameGroup }
  }

  const segments = getPathSegments(url)
  const group = segments.find((segment) => groupRegex.test(segment))

  if (!group) {
    return { kind: 'home', scriptPath: parsedUrl.pathname }
  }

  const scriptPath = `/${segments.slice(0, segments.indexOf(group)).join('/')}`

  return { kind: 'page', scriptPath, group }
}

export const pmwikiHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isPmwikiHtml })) {
      return false
    }

    return parsePmwikiUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePmwikiUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsed || !pageFeeds) {
      return []
    }

    const origin = getOrigin(url)

    if (!origin) {
      return []
    }

    // The table drops one trailing slash from a root, so a script path ending in one, as `/wiki/`,
    // keeps it.
    const root = `${origin}${parsed.scriptPath}/`

    if (parsed.kind === 'page') {
      return [
        pageFeeds.getFeedEntry('group-changes', {
          values: { root, group: parsed.group },
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('group-changes', {
          values: { root, group: parsed.group },
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('site-changes', { values: { root }, format: 'rss' }),
        pageFeeds.getFeedEntry('site-changes', { values: { root }, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('site-changes', { values: { root }, format: 'rss' }),
      pageFeeds.getFeedEntry('site-changes', { values: { root }, format: 'atom' }),
    ]
  },
}
