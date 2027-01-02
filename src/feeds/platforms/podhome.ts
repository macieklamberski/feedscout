import { anyWordMatchesAnyOf } from 'trousse'
import { podhome } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElements, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

// Every show site, on serve.podhome.fm or a custom domain, loads the servesite assets and links
// the show feed at serve.podhome.fm/rss/{id}, an id the page URL does not carry.
export type PodhomePage = { feedIds: Array<string> }

const feeds = withHintLabels(podhome.feeds)

const getPodhomePage = (
  content: string | undefined,
  readLink: ReadLinkFn,
): PodhomePage | undefined => {
  if (!content?.includes('cdn.podhome.fm/servesite')) {
    return
  }

  const links = findElements(content, (element) => {
    return (
      element.name === 'link' &&
      anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate']) &&
      readLinkAttribute(element, 'href', readLink) !== undefined
    )
  })
  const feedIds: Array<string> = []

  for (const link of links) {
    const feedUrl = readLinkAttribute(link, 'href', readLink) ?? ''
    const feedId = podhome.feeds.readUrl(feedUrl)?.values.feedId

    if (feedId) {
      feedIds.push(feedId)
    }
  }

  if (feedIds.length === 0) {
    return
  }

  return { feedIds }
}

export const podhomeHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content } = context

    return getPodhomePage(content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getPodhomePage(content, getReadLink(url, context))

    if (!page) {
      return []
    }

    return page.feedIds.map((feedId) => {
      return feeds.getFeedEntry('podcast', { values: { feedId } })
    })
  },

  getFeedHint: feeds.getFeedHint,
}
