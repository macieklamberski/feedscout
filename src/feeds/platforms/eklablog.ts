import { eklablog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  defaultReadLink,
  findElement,
  hasMarker,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: comments.

export type EklablogUrl = { kind: 'blog' } | { kind: 'customDomain' }

const feeds = withHintLabels(eklablog.feeds)

// Every blog page loads the login ping script from connect.eklablog.com, on a custom domain too.
export const isEklablogHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  const script = findElement(content, (element) => {
    if (element.name !== 'script') {
      return false
    }

    return (
      eklablog.pages.readUrl(readLinkAttribute(element, 'src', readLink) ?? '')?.key === 'connect'
    )
  })

  return script !== undefined
}

export const parseEklablogUrl = (url: string): EklablogUrl | undefined => {
  const page = eklablog.pages.readUrl(url)

  // Eklablog serves blogs on 20 domains. Only its branded one is listed, and a blog on another one
  // or on a custom domain is known by its marker.
  if (!page) {
    return { kind: 'customDomain' }
  }

  if (page.key === 'platform') {
    return
  }

  return { kind: 'blog' }
}

export const eklablogHandler: PlatformHandler = {
  match: (url, { content, headers, ...context } = {}) => {
    const parsed = parseEklablogUrl(url)

    if (parsed?.kind === 'customDomain') {
      // The asset links are absolute, so they are read with no page to resolve against.
      const readLink = createReadLink(undefined, context.resolveUrlFn)

      return hasMarker(content, headers, { html: isEklablogHtml }, readLink)
    }

    return parsed !== undefined
  },

  resolve: (url) => {
    const parsed = parseEklablogUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsed || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('posts'), pageFeeds.getFeedEntry('comments')]
  },

  getFeedHint: feeds.getFeedHint,
}
