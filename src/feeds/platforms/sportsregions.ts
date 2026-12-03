import { sportsregions } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type SportsregionsUrl = { kind: 'club' }

const feeds = withHintLabels(sportsregions.feeds)

// The footer of every club site links the platform's abuse report form, on custom domains too.
export const isSportsregionsHtml = (content: string): boolean => {
  return content.includes('www.sportsregions.fr/signaler-un-contenu-inapproprie')
}

export const parseSportsregionsUrl = (url: string): SportsregionsUrl | undefined => {
  const page = sportsregions.pages.readUrl(url)

  if (!page || page.key === 'portal') {
    return
  }

  return { kind: 'club' }
}

export const sportsregionsHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (parseSportsregionsUrl(url)) {
      return true
    }

    // The portal and the help center print the same footer.
    if (sportsregions.isOwnHost(url)) {
      return false
    }

    return hasMarker(content, headers, { html: isSportsregionsHtml }, url)
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    // The events page filtered by event type or group links the events feed with the same filter.
    const filtered = sportsregions.pages.readUrl(url, { isAnyHost: true })

    if (filtered?.key === 'filtered-events') {
      return [
        page.getFeedEntry('filtered-events', {
          values: filtered.values,
          rawValues: filtered.rawValues,
        }),
        page.getFeedEntry('news'),
        page.getFeedEntry('events'),
      ]
    }

    return [page.getFeedEntry('news'), page.getFeedEntry('events')]
  },

  getFeedHint: feeds.getFeedHint,
}
