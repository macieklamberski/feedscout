import { getOrigin, isAnyOf } from 'trousse'
import { gancio } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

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
  resolveUrlFn?: ResolveUrlFn,
): GancioPage | undefined => {
  const readLink = createReadLink(url, resolveUrlFn)
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      isAnyOf(element.attribs.rel, 'stylesheet') &&
      readAssetUrl(readLinkAttribute(element, 'href', readLink))?.key === 'stylesheet'
    )
  })

  // The layout also loads the events web component, which a theme cannot drop.
  const script = findElement(content, (element) => {
    return (
      element.name === 'script' &&
      readAssetUrl(readLinkAttribute(element, 'src', readLink))?.key === 'script'
    )
  })

  const linkUrl = readLinkAttribute(link, 'href', readLink)

  if (!link || !script || getOrigin(linkUrl) !== getOrigin(url)) {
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
  match: (url, { content, resolveUrlFn } = {}) => {
    return getGancioPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getGancioPage(url, content, resolveUrlFn)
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
