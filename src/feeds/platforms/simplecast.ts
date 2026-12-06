import { isNonEmptyString } from 'trousse'
import { simplecast } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { parseResponseJson } from '../../favicons/utils.js'
import type { FeedEnricher } from '../types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: all shapes.

export type SimplecastUrl = { kind: 'show'; show: string }

const platform = 'simplecast'

const feeds = withHintLabels(simplecast.feeds)

export const parseSimplecastUrl = (url: string): SimplecastUrl | undefined => {
  const page = simplecast.pages.readUrl(url)

  if (page?.key !== 'show') {
    return
  }

  return { kind: 'show', show: page.values.show }
}

export const simplecastHandler: PlatformHandler = {
  match: (url) => {
    return parseSimplecastUrl(url) !== undefined
  },

  // A show page is a script shell that names no feed, and the feed token is not the podcast id.
  resolve: (url) => {
    const parsed = parseSimplecastUrl(url)

    if (!parsed) {
      return []
    }

    return [{ platform, id: parsed.show, url }]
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
  const feedUrl = parseResponseJson(await context.fetchFn(podcastUrl))?.feed_url

  if (!isNonEmptyString(feedUrl)) {
    return []
  }

  return [feedUrl]
}
