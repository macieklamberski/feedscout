import { getPathSegments, isAnyOf } from 'trousse'
import { ojs } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles.
// Handler needed for: announcements.

export type OjsPage = { kind: 'journal'; journalUrl: string }

// OJS loads its theme stylesheets through the component router under the journal's root.
const componentRouterRegex = /^(https?:\/\/.+?)\/\$\$\$call\$\$\$\//i

const feeds = withHintLabels(ojs.feeds)

export const isOjsHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Open Journal Systems')
}

export const isOjsHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('OJSSID')
}

export const getOjsPage = (content: string | undefined): OjsPage | undefined => {
  const stylesheet = findElement(content, (element) => {
    return element.name === 'link' && componentRouterRegex.test(element.attribs.href ?? '')
  })
  const rootUrl = stylesheet?.attribs.href?.match(componentRouterRegex)?.[1]

  if (!rootUrl) {
    return
  }

  // The site-wide pages of a multi-journal install sit under the reserved `index` path.
  if (isAnyOf(getPathSegments(rootUrl).at(-1), 'index')) {
    return
  }

  // An OJS 3.5 locale feed url loops on a cookie redirect without a cookie, so the root, which
  // redirects to the default locale, is emitted.
  return { kind: 'journal', journalUrl: rootUrl }
}

export const ojsHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isOjsHtml, headers: isOjsHeaders }, url)) {
      return false
    }

    return getOjsPage(content) !== undefined
  },

  resolve: (_url, content) => {
    const page = getOjsPage(content)

    if (!page) {
      return []
    }

    const params = { root: page.journalUrl }

    return [
      feeds.getFeedEntry('articles', { values: params, format: 'atom' }),
      feeds.getFeedEntry('articles', { values: params, format: 'rdf' }),
      feeds.getFeedEntry('articles', { values: params, format: 'rss' }),
      feeds.getFeedEntry('announcements', { values: params, format: 'atom' }),
      feeds.getFeedEntry('announcements', { values: params, format: 'rdf' }),
      feeds.getFeedEntry('announcements', { values: params, format: 'rss' }),
    ]
  },
}
