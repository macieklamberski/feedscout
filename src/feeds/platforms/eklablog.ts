import { eklablog } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: comments.

export type EklablogUrl = { kind: 'blog' } | { kind: 'customDomain' }

const feeds = withHintLabels(eklablog.feeds)

const isConnectScript = (src: string | undefined, resolveUrlFn?: DiscoverResolveUrlFn): boolean => {
  return (
    eklablog.pages.readUrl(repairAndResolveUrl(src ?? '', undefined, resolveUrlFn) ?? '')?.key ===
    'connect'
  )
}

// Every blog page loads the login ping script from connect.eklablog.com, on a custom domain too.
export const isEklablogHtml = (content: string, resolveUrlFn?: DiscoverResolveUrlFn): boolean => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && isConnectScript(element.attribs.src, resolveUrlFn)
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
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    const parsed = parseEklablogUrl(url)

    if (parsed?.kind === 'customDomain') {
      const markers = { html: (page: string) => isEklablogHtml(page, resolveUrlFn) }

      return hasMarker(content, headers, markers, url)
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
