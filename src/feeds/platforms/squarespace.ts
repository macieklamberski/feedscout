import { includesAnyOf } from 'trousse'
import { squarespace } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type SquarespaceUrl =
  | { kind: 'collection'; collection: string }
  | { kind: 'category'; collection: string; category: string }
  | { kind: 'tag'; collection: string; tag: string }

const feeds = withHintLabels(squarespace.feeds)

export const isSquarespaceHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('server'), 'squarespace')
}

// A category or tag page filters its collection, by path or by query.
export const parseSquarespaceUrl = (url: string): SquarespaceUrl | undefined => {
  const page = squarespace.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'category') {
    return { kind: 'category', collection: page.values.collection, category: page.values.category }
  }

  if (page?.key === 'tag') {
    return { kind: 'tag', collection: page.values.collection, tag: page.values.tag }
  }

  if (page?.key === 'collection') {
    return { kind: 'collection', collection: page.values.collection }
  }
}

export const squarespaceHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isSquarespaceHeaders }, url)) {
      return false
    }

    return parseSquarespaceUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseSquarespaceUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = squarespace.pages.readUrl(url, { isAnyHost: true })?.rawValues

    if (parsed.kind === 'category') {
      const params = { collection: parsed.collection, category: parsed.category }

      return [
        page.getFeedEntry('category', { values: params, rawValues, format: 'rss' }),
        page.getFeedEntry('collection', {
          values: { collection: parsed.collection },
          rawValues,
          format: 'rss',
        }),
      ]
    }

    if (parsed.kind === 'tag') {
      const params = { collection: parsed.collection, tag: parsed.tag }

      return [
        page.getFeedEntry('tag', { values: params, rawValues }),
        page.getFeedEntry('collection', {
          values: { collection: parsed.collection },
          rawValues,
          format: 'rss',
        }),
      ]
    }

    return [
      page.getFeedEntry('collection', {
        values: { collection: parsed.collection },
        rawValues,
        format: 'rss',
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
