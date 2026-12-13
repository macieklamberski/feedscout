import { parseUrl } from 'trousse'
import { spip } from 'urlatlas'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  findElement,
  getReadLink,
  hasMarker,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles, author, keyword, section.
// Handler needed for: article-comments.

type SpipObject = (typeof objectKinds)[keyof typeof objectKinds]

export type SpipPage =
  | { kind: SpipObject; site: PlatformSite; id: string }
  | { kind: 'home'; site: PlatformSite }

const notFoundClassRegex = /\bpage_404\b/

// SPIP names its objects in French, which the table's page keys translate.
const objectKinds = {
  article: 'article',
  section: 'rubrique',
  keyword: 'mot',
  author: 'auteur',
} as const

const feeds = withHintLabels(spip.feeds)

// SPIP sends `Composed-By` on every page it composes, and `X-Spip-Cache` when its page cache is
// on. An install can silence `Composed-By` and still send the cache header.
export const isSpipHeaders = (headers: Headers): boolean => {
  if (headers.get('composed-by')?.startsWith('SPIP')) {
    return true
  }

  return headers.has('x-spip-cache')
}

// Rewritten URLs such as `/Some-Title` name no id, and SPIP answers any id with a well-formed
// empty feed, so those pages get the site feed alone. A rewritten URL with folders needs a
// `<base href>` at the install root for its relative `spip.php` links to work.
export const getSpipPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): SpipPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const baseElement = findElement(content, (element) => {
    return element.name === 'base' && readLinkAttribute(element, 'href', readLink) !== undefined
  })
  const baseHref = readLinkAttribute(baseElement, 'href', readLink)
  const baseUrl = parseUrl(baseHref) ?? parsedUrl
  // The install root is the folder of the base URL, where its relative `spip.php` links lead. The
  // base URL can name another origin than the page.
  const site = readPlatformSite(spip.pages, parseUrl('.', baseUrl)?.href ?? '')

  if (!site) {
    return
  }

  // The `page` URL type writes `spip.php?article12` and the `html` type `article12.html`. Every
  // install also answers the template form, `spip.php?page=article&id_article=12`.
  const object = spip.pages.readUrl(url, { isAnyHost: true })
  // SPIP answers a made-up id with an empty feed, and its not-found page marks the root element.
  const notFound = findElement(content, (element) => {
    return element.name === 'html' && notFoundClassRegex.test(element.attribs.class ?? '')
  })

  if (!object || object.key === 'home' || notFound) {
    return { kind: 'home', site }
  }

  return { kind: objectKinds[object.key], site, id: object.values.id }
}

export const spipHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { headers: isSpipHeaders }, getReadLink(url, context))) {
      return false
    }

    return getSpipPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getSpipPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const { site } = page

    // The comments plugin serves this. An install without it answers 404 or 500. The plugin's
    // Atom template is Atom 0.3 with each entry wrapped in an `<item>`, which parses with no
    // entries, so only the RSS one is emitted.
    if (page.kind === 'article') {
      return [
        feeds.getFeedEntry('article-comments', { values: { ...site, id: page.id } }),
        feeds.getFeedEntry('articles', { values: site }),
      ]
    }

    if (page.kind === 'rubrique') {
      return [
        feeds.getFeedEntry('section', { values: { ...site, id: page.id } }),
        feeds.getFeedEntry('articles', { values: site }),
      ]
    }

    if (page.kind === 'mot') {
      return [
        feeds.getFeedEntry('keyword', { values: { ...site, id: page.id } }),
        feeds.getFeedEntry('articles', { values: site }),
      ]
    }

    if (page.kind === 'auteur') {
      return [
        feeds.getFeedEntry('author', { values: { ...site, id: page.id } }),
        feeds.getFeedEntry('articles', { values: site }),
      ]
    }

    return [feeds.getFeedEntry('articles', { values: site })]
  },
}
