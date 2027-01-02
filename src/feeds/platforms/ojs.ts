import { isAnyOf } from 'trousse'
import { ojs } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElement, hasMetaContent, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles.
// Handler needed for: announcements.

export type OjsPage = { kind: 'journal'; scheme: string; host: string; base?: Array<string> }

const feeds = withHintLabels(ojs.feeds)

export const isOjsHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Open Journal Systems')
}

export const isOjsHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('OJSSID')
}

const readComponentUrl = (componentUrl: string | undefined) => {
  return ojs.pages.readUrl(componentUrl ?? '', { isAnyHost: true })
}

// OJS loads its theme stylesheets through the component router under the journal's root.
export const getOjsPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): OjsPage | undefined => {
  const stylesheet = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readComponentUrl(readLinkAttribute(element, 'href', readLink)) !== undefined
    )
  })
  const component = readComponentUrl(readLinkAttribute(stylesheet, 'href', readLink))

  if (!component) {
    return
  }

  const { scheme, host, base } = component.values

  // The site-wide pages of a multi-journal install sit under the reserved `index` path.
  if (isAnyOf(base?.at(-1), 'index')) {
    return
  }

  // An OJS 3.5 locale feed url loops on a cookie redirect without a cookie, so the root, which
  // redirects to the default locale, is emitted.
  return { kind: 'journal', scheme, host, base }
}

export const ojsHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isOjsHtml, headers: isOjsHeaders })) {
      return false
    }

    return getOjsPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getOjsPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const params = { scheme: page.scheme, host: page.host, base: page.base }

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
