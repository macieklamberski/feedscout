import { parseFeed } from 'feedsmith'
import { isNonEmptyString } from 'trousse'
import { medium } from 'urlatlas'
import { medium as mediumFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'medium'

const getFeedId = (url: string): string | undefined => {
  const page = medium.pages.readUrl(url)

  if (page?.key === 'user') {
    return `@${page.values.username}`
  }

  if (page?.key === 'publication') {
    return page.values.publication
  }

  if (page?.key === 'subdomain') {
    return page.values.subdomain
  }
}

// A user subdomain answers 404 at medium.com/feed/{subdomain}, and its own host serves the feed.
const getFeedUrl = (url: string): string | undefined => {
  const page = medium.pages.readUrl(url)

  if (page?.key === 'user') {
    return medium.feeds.getFeedUrl('posts', { values: page.values })
  }

  if (page?.key === 'publication') {
    return medium.feeds.getFeedUrl('publication', { values: page.values })
  }

  if (page?.key === 'subdomain') {
    return medium.feeds.forSite(url)?.getFeedUrl('publication')
  }
}

export const mediumHandler: PlatformHandler = {
  match: (url) => {
    return getFeedId(url) !== undefined
  },

  resolve: (url) => {
    const id = getFeedId(url)

    if (!id) {
      return []
    }

    return [{ platform, id, url }]
  },
}

export const mediumEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const feedUrl = getFeedUrl(ref.url)

  if (!feedUrl) {
    return []
  }

  const response = await context.fetchFn(feedUrl)
  const result = parseFeed(getResponseText(response))
  const value = result.format === 'rss' ? result.feed.image?.url : undefined
  const imageUrl = isNonEmptyString(value)
    ? createReadLink(feedUrl, context.resolveUrlFn)(value)
    : undefined

  // Publications without a logo carry Medium's wordmark.
  if (!imageUrl || mediumFavicons.readUrl(imageUrl)?.key === 'placeholder') {
    return []
  }

  return [mediumFavicons.getMainFaviconUrl(imageUrl) ?? imageUrl]
}
