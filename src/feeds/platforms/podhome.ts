import { podhome } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElements, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

// Every show site, on serve.podhome.fm or a custom domain, loads the servesite assets and links
// the show feed at serve.podhome.fm/rss/{id}, an id the page URL does not carry.
export type PodhomePage = { feedIds: Array<string> }

const assetPath = 'cdn.podhome.fm/servesite'

const feeds = withHintLabels(podhome.feeds)

const getPodhomePage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): PodhomePage | undefined => {
  if (!content?.includes(assetPath)) {
    return
  }

  const readLink = createReadLink(url, resolveUrlFn)
  const links = findElements(content, (element) => {
    return (
      element.name === 'link' &&
      element.attribs.rel === 'alternate' &&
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
  match: (url, { content, resolveUrlFn } = {}) => {
    return getPodhomePage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getPodhomePage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return page.feedIds.map((feedId) => {
      return feeds.getFeedEntry('podcast', { values: { feedId } })
    })
  },

  getFeedHint: feeds.getFeedHint,
}
