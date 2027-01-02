import { anyWordMatchesAnyOf, getOrigin } from 'trousse'
import { gancio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasRowText } from '../../common/utils/markers.js'
import { findElement, findScriptUrl, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type GancioPage =
  | { kind: 'tag' | 'place' | 'collection'; base: Array<string>; value: string }
  | { kind: 'site'; base: Array<string> }

const feeds = withHintLabels(gancio.feeds)

const readAssetUrl = (assetUrl: string | undefined) => {
  return gancio.pages.readUrl(assetUrl ?? '', { isAnyHost: true })
}

// The default layout prints the `custom_css` stylesheet in every page head, at the install's root.
const getGancioPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): GancioPage | undefined => {
  if (
    !hasRowText(content, readLink, gancio.pages, 'stylesheet') ||
    !hasRowText(content, readLink, gancio.pages, 'script')
  ) {
    return
  }

  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      anyWordMatchesAnyOf(element.attribs.rel ?? '', ['stylesheet']) &&
      readAssetUrl(readLinkAttribute(element, 'href', readLink))?.key === 'stylesheet'
    )
  })

  // The layout also loads the events web component, which a theme cannot drop.
  const scriptUrl = findScriptUrl(content, readLink, (url) => readAssetUrl(url)?.key === 'script')

  const linkUrl = readLinkAttribute(link, 'href', readLink)

  if (!link || !scriptUrl || getOrigin(linkUrl) !== getOrigin(readLink('/'))) {
    return
  }

  const base = readAssetUrl(linkUrl)?.values.base ?? []
  // The stylesheet counts only when its root holds the page.
  const page = gancio.pages.readUrl(url, { isAnyHost: true, base })

  if (!page) {
    return
  }

  // A place page is `/place/{id}/{name}`, and the feed takes the id.
  if (page.key === 'tag') {
    return { kind: 'tag', base, value: page.values.tag }
  }

  if (page.key === 'place') {
    return { kind: 'place', base, value: page.values.place }
  }

  if (page.key === 'collection') {
    return { kind: 'collection', base, value: page.values.collection }
  }

  return { kind: 'site', base }
}

export const gancioHandler: PlatformHandler = {
  match: (url, { content, ...context } = {}) => {
    return getGancioPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = getGancioPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base } = page
    const rawValues = gancio.pages.readUrl(url, { isAnyHost: true, base })?.rawValues

    // Gancio 1 ignores `?tags=` and `?places=` on an instance that sets a home collection,
    // and serves that collection in their place.
    if (page.kind === 'tag') {
      return [pageFeeds.getFeedEntry('tag', { values: { base, tag: page.value }, rawValues })]
    }

    if (page.kind === 'place') {
      return [pageFeeds.getFeedEntry('place', { values: { base, place: page.value }, rawValues })]
    }

    if (page.kind === 'collection') {
      return [
        pageFeeds.getFeedEntry('collection', {
          values: { base, collection: page.value },
          rawValues,
        }),
      ]
    }

    return [pageFeeds.getFeedEntry('site', { values: { base } })]
  },
}
