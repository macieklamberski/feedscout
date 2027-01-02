import { isNonEmptyString } from 'trousse'
import { simplecast } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import type { FeedEnricher } from '../types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: all shapes.

const platform = 'simplecast'

const feeds = withHintLabels(simplecast.feeds)

const getShow = (url: string): string | undefined => {
  const page = simplecast.pages.readUrl(url)

  if (page?.key === 'show') {
    return page.values.show
  }
}

export const simplecastHandler: PlatformHandler = {
  match: (url) => {
    return getShow(url) !== undefined
  },

  // A show page is a script shell that names no feed, and the feed token is not the podcast id.
  resolve: (url) => {
    const show = getShow(url)

    if (!show) {
      return []
    }

    return [{ platform, id: show, url }]
  },

  getFeedHint: feeds.getFeedHint,
}

// The site search answers the podcast id for a show address, and the podcast answers its feed URL.
export const simplecastEnricher: FeedEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  // The site search answers 404 for a simplecast.fm address.
  const showUrl = simplecast.pages.buildUrl('show', { scheme: 'https', show: ref.id })

  if (!showUrl) {
    return []
  }

  const searchResponse = await context.fetchFn('https://api.simplecast.com/sites/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: showUrl }),
  })
  const podcastId = parseResponseJson(searchResponse)?.podcast?.id

  if (!isNonEmptyString(podcastId)) {
    return []
  }

  const podcastUrl = `https://api.simplecast.com/podcasts/${encodeURIComponent(podcastId)}`
  const podcastResponse = await context.fetchFn(podcastUrl)
  const value = getPointedUrl(parseResponseJson(podcastResponse), ['/feed_url'])
  const feedUrl = getResponseReadLink(podcastResponse, context)(value)

  if (feedUrl) {
    return [feedUrl]
  }

  return []
}
