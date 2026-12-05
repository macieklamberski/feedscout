import { parseUrl } from 'trousse'
import { spip } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles, author, keyword, section.
// Handler needed for: article-comments.

type SpipObject = (typeof objectKinds)[keyof typeof objectKinds]

export type SpipPage =
  | { kind: SpipObject; scriptUrl: string; id: string }
  | { kind: 'home'; scriptUrl: string }

const notFoundClassRegex = /\bpage_404\b/

// SPIP names its objects in French, which the table's page keys translate.
const objectKinds = {
  article: 'article',
  section: 'rubrique',
  keyword: 'mot',
  author: 'auteur',
} as const

const scriptName = 'spip.php'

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
export const getSpipPage = (url: string, content: string | undefined): SpipPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const base = findElement(content, (element) => {
    return element.name === 'base' && Boolean(element.attribs.href)
  })
  const baseUrl = parseUrl(base?.attribs.href, parsedUrl) ?? parsedUrl
  const scriptUrl = parseUrl(scriptName, baseUrl)?.href

  if (!scriptUrl) {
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
    return { kind: 'home', scriptUrl }
  }

  return { kind: objectKinds[object.key], scriptUrl, id: object.values.id }
}

export const spipHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isSpipHeaders }, url)) {
      return false
    }

    return getSpipPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getSpipPage(url, content)

    if (!page) {
      return []
    }

    const root = page.scriptUrl.slice(0, -scriptName.length)

    // The comments plugin serves this. An install without it answers 404 or 500. The plugin's
    // Atom template is Atom 0.3 with each entry wrapped in an `<item>`, which parses with no
    // entries, so only the RSS one is emitted.
    if (page.kind === 'article') {
      return [
        feeds.getFeedEntry('article-comments', { values: { root, id: page.id } }),
        feeds.getFeedEntry('articles', { values: { root } }),
      ]
    }

    if (page.kind === 'rubrique') {
      return [
        feeds.getFeedEntry('section', { values: { root, id: page.id } }),
        feeds.getFeedEntry('articles', { values: { root } }),
      ]
    }

    if (page.kind === 'mot') {
      return [
        feeds.getFeedEntry('keyword', { values: { root, id: page.id } }),
        feeds.getFeedEntry('articles', { values: { root } }),
      ]
    }

    if (page.kind === 'auteur') {
      return [
        feeds.getFeedEntry('author', { values: { root, id: page.id } }),
        feeds.getFeedEntry('articles', { values: { root } }),
      ]
    }

    return [feeds.getFeedEntry('articles', { values: { root } })]
  },
}
