import { castos } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  defaultReadLink,
  findTextUrlValue,
  type ReadLinkFn,
} from '../../common/utils/links.js'

// Discoverability: Discoverable without handler.

export type CastosPage = { kind: 'show'; slug: string; feedId?: string }

const feeds = withHintLabels(castos.feeds)

export const getCastosPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = defaultReadLink,
): CastosPage | undefined => {
  const page = castos.pages.readUrl(url)

  if (page?.key !== 'show') {
    return
  }

  // The feed id is opaque, so it is read from the feed link every show page carries. The site feed
  // link reads as the same feed with no id, so it is skipped.
  const feedId = findTextUrlValue(
    content,
    (href) => castos.feeds.readUrl(href)?.values.feedId,
    readLink,
  )

  return { kind: 'show', slug: page.values.slug, feedId }
}

export const castosHandler: PlatformHandler = {
  match: (url) => {
    return castos.pages.readUrl(url)?.key === 'show'
  },

  resolve: (url, context = {}) => {
    // The feed links are absolute, so they are read with no page to resolve against.
    const readLink = createReadLink(undefined, context.resolveUrlFn)
    const page = getCastosPage(url, context.content, readLink)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('podcast', { values: { feedId: page.feedId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
