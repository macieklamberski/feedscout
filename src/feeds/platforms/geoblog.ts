import { execOn, parseResolvedUrl } from 'trousse'
import { geoblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  type Element,
  findDescendant,
  findElement,
  getReadLink,
  type ReadLinkFn,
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
  readLink: ReadLinkFn,
): GeoblogPage | undefined => {
  const page = geoblog.pages.readUrl(url)

  if (!page) {
    return
  }

  const readTripPath = (element: Element | undefined): string | undefined => {
    return parseResolvedUrl(readLinkAttribute(element, 'href', readLink))?.pathname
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
  match: (url, { content, ...context } = {}) => {
    return getGeoblogPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = getGeoblogPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('trip', { values: { tripId: page.tripId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
