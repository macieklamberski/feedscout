import { getAnyOf, includesAnyOf, resolveUrl } from 'trousse'
import { lemmy } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasClass, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: community, local, user.
// Handler needed for: all.

type LemmyQuery = { sort?: string; limit?: string }

export type LemmyUrl =
  | ({ kind: 'community'; community: string } & LemmyQuery)
  | ({ kind: 'user'; username: string } & LemmyQuery)
  | ({ kind: 'home' } & LemmyQuery)

export type LemmyPage = LemmyUrl

const validSorts = [
  'Active',
  'Hot',
  'New',
  'Old',
  'TopHour',
  'TopSixHour',
  'TopTwelveHour',
  'TopDay',
  'TopWeek',
  'TopMonth',
  'TopThreeMonths',
  'TopSixMonths',
  'TopNineMonths',
  'TopYear',
  'TopAll',
  'Controversial',
  'Scaled',
  'MostComments',
  'NewComments',
]

const feeds = withHintLabels(lemmy.feeds)

export const parseLemmyUrl = (url: string): LemmyUrl | undefined => {
  const page = lemmy.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const { sort, limit } = page.values

  if (page.key === 'community') {
    return { kind: 'community', community: page.values.community, sort, limit }
  }

  if (page.key === 'user') {
    return { kind: 'user', username: page.values.username, sort, limit }
  }

  return { kind: 'home', sort, limit }
}

export const getLemmyPage = (url: string, content: string | undefined): LemmyPage | undefined => {
  const parsed = parseLemmyUrl(url)

  if (!parsed) {
    return
  }

  // The page advertises its feeds with the instance's default sort, which a feed URL without a sort
  // does not follow.
  const link = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'alternate'
  })
  const feedUrl = resolveUrl(link?.attribs.href ?? '', url)
  const linkSort = feedUrl
    ? lemmy.pages.readUrl(feedUrl, { isAnyHost: true })?.values.sort
    : undefined
  const sort = getAnyOf(parsed.sort, validSorts) ?? getAnyOf(linkSort, validSorts)

  return { ...parsed, sort }
}

// Current Lemmy serves no generator meta.
export const isLemmyHtml = (content: string): boolean => {
  return (
    findElement(content, (element) => hasClass(element, 'lemmy-site')) !== undefined ||
    hasMetaContent(content, 'generator', 'Lemmy')
  )
}

export const isLemmyHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-powered-by'), 'lemmy')
}

export const lemmyHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!parseLemmyUrl(url)) {
      return false
    }

    return hasMarker(content, headers, { html: isLemmyHtml, headers: isLemmyHeaders }, url)
  },

  resolve: (url, content) => {
    const page = getLemmyPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { sort, limit } = page
    const rawValues = lemmy.pages.readUrl(url, { isAnyHost: true })?.rawValues

    if (page.kind === 'community') {
      return [
        pageFeeds.getFeedEntry('community', {
          values: { community: page.community, sort, limit },
          rawValues,
        }),
      ]
    }

    if (page.kind === 'user') {
      return [
        pageFeeds.getFeedEntry('user', {
          values: { username: page.username, sort, limit },
          rawValues,
        }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('all', { values: { sort, limit } }),
      pageFeeds.getFeedEntry('local', { values: { sort, limit } }),
    ]
  },
}
