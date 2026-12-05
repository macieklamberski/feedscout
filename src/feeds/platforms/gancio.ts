import { endsWithAnyOf, getAnyOf, getPathSegments, isAnyOf, parseUrl } from 'trousse'
import { gancio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const customCssPathRegex = /\/custom_css$/i
const trailingSlashesRegex = /(?<!\/)\/+$/

export type GancioPage =
  | { kind: 'tag' | 'place' | 'collection'; rootUrl: string; value: string }
  | { kind: 'site'; rootUrl: string }

const sections = ['tag', 'place', 'collection'] as const

const feeds = withHintLabels(gancio.feeds)

// The default layout prints the `custom_css` stylesheet in every page head, at the install's root.
const getGancioPage = (url: string, content: string | undefined): GancioPage | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      isAnyOf(element.attribs.rel, 'stylesheet') &&
      customCssPathRegex.test(element.attribs.href ?? '')
    )
  })

  // The layout also loads the events web component, which a theme cannot drop.
  const script = findElement(content, (element) => {
    return element.name === 'script' && endsWithAnyOf(element.attribs.src, '/gancio-events.es.js')
  })

  if (!link?.attribs.href || !script) {
    return
  }

  const stylesheetUrl = parseUrl(link.attribs.href, url)
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const { origin, pathname } = parsedUrl

  if (!stylesheetUrl || stylesheetUrl.origin !== origin) {
    return
  }

  const rootPath = stylesheetUrl.pathname
    .replace(customCssPathRegex, '')
    .replace(trailingSlashesRegex, '')

  // The stylesheet counts only when its root holds the page.
  if (!`${pathname}/`.startsWith(`${rootPath}/`)) {
    return
  }

  const rootUrl = `${origin}${rootPath}`
  const [section, value] = getPathSegments(url).slice(getPathSegments(rootUrl).length)
  const kind = getAnyOf(section, sections)

  // A place page is `/place/{id}/{name}`, and the feed takes the id.
  if (value && kind) {
    return { kind, rootUrl, value }
  }

  return { kind: 'site', rootUrl }
}

export const gancioHandler: PlatformHandler = {
  match: (url, content) => {
    return getGancioPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getGancioPage(url, content)

    if (!page) {
      return []
    }

    const root = page.rootUrl
    const rawValues = gancio.pages.readUrl(url, { isAnyHost: true })?.rawValues

    // Gancio 1 ignores `?tags=` and `?places=` on an instance that sets a home collection,
    // and serves that collection in their place.
    if (page.kind === 'tag') {
      return [feeds.getFeedEntry('tag', { values: { root, tag: page.value }, rawValues })]
    }

    if (page.kind === 'place') {
      return [feeds.getFeedEntry('place', { values: { root, place: page.value }, rawValues })]
    }

    if (page.kind === 'collection') {
      return [
        feeds.getFeedEntry('collection', { values: { root, collection: page.value }, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('site', { values: { root } })]
  },
}
