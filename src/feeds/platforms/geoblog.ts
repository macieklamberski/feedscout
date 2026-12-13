import { execOn, parseUrl } from 'trousse'
import { geoblog } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  type Element,
  findDescendant,
  findElement,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: trip.

export type GeoblogPage = { kind: 'trip' | 'entry'; tripId: string }

const tripPathRegex = /^\/podroz\/(\d+)(?:\/|$)/i

const feeds = withHintLabels(geoblog.feeds)

// A trip feed answers on any user's host, under that user's name, so the trip comes from the page.
// Trip and entry pages link their own trip in the breadcrumb, and the user's other trips elsewhere.
const getGeoblogPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): GeoblogPage | undefined => {
  const page = geoblog.pages.readUrl(url)

  if (!page) {
    return
  }

  const readLink = createReadLink(url, resolveUrlFn)
  const readTripPath = (element: Element | undefined): string | undefined => {
    return parseUrl(readLinkAttribute(element, 'href', readLink))?.pathname
  }

  const breadcrumb = findElement(content, (element) => {
    return element.name === 'div' && element.attribs.id === 'linkPath'
  })
  const anchor = breadcrumb
    ? findDescendant(breadcrumb, (element) => {
        return element.name === 'a' && tripPathRegex.test(readTripPath(element) ?? '')
      })
    : undefined
  const tripId = execOn(tripPathRegex, readTripPath(anchor))?.[1]

  if (!tripId) {
    return
  }

  return { kind: page.key, tripId }
}

export const geoblogHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return getGeoblogPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getGeoblogPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('trip', { values: { tripId: page.tripId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
