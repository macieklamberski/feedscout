import { geoblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: trip.

export type GeoblogPage = { kind: 'trip' | 'entry'; tripId: string }

const tripPathRegex = /^\/podroz\/(\d+)(?:\/|$)/i

const feeds = withHintLabels(geoblog.feeds)

// A trip feed answers on any user's host, under that user's name, so the trip comes from the page.
// Trip and entry pages link their own trip by a relative path, in the breadcrumb, and the user's
// other trips by absolute urls.
const getGeoblogPage = (url: string, content: string | undefined): GeoblogPage | undefined => {
  const page = geoblog.pages.readUrl(url)

  if (!page) {
    return
  }

  const anchor = findElement(content, (element) => {
    return element.name === 'a' && tripPathRegex.test(element.attribs.href ?? '')
  })
  const tripId = tripPathRegex.exec(anchor?.attribs.href ?? '')?.[1]

  if (!tripId) {
    return
  }

  return { kind: page.key, tripId }
}

export const geoblogHandler: PlatformHandler = {
  match: (url, { content } = {}) => {
    return getGeoblogPage(url, content) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getGeoblogPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('trip', { values: { tripId: page.tripId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
