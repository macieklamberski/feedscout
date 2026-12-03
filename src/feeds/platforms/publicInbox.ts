import { getPathSegments, isHostOf, parseUrl } from 'trousse'
import { publicInbox } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type PublicInboxPage =
  | { kind: 'inbox'; inboxUrl: string }
  | { kind: 'message'; inboxUrl: string; messageId: string }

const hosts = publicInbox.hosts.exact

// A file at the root, such as the list of inboxes, is no inbox.
const fileRegex = /\.(?:html?|txt|json|xml|ico)$/i

// The core navigation links help relative to the page, one `../` per level below the inbox root.
const helpLinkRegex = /href="((?:\.\.\/)*)_\/text\/help\/?"/i

const feeds = withHintLabels(publicInbox.feeds)

export const isPublicInboxHtml = (content: string): boolean => {
  return helpLinkRegex.test(content) && content.includes('_/text/color')
}

export const getPublicInboxPage = (url: string, content?: string): PublicInboxPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const segments = getPathSegments(url)
  let rootLength: number

  if (content && isPublicInboxHtml(content)) {
    const upLevels = helpLinkRegex.exec(content)?.[1] ?? ''
    rootLength = segments.length - upLevels.length / 3
  } else if (isHostOf(url, hosts) && segments.length > 0) {
    rootLength = 1
  } else {
    return
  }

  const inboxSegments = segments.slice(0, rootLength)

  if (rootLength < 0 || fileRegex.test(inboxSegments.at(-1) ?? '')) {
    return
  }

  const inboxPath = inboxSegments.map((segment) => `${segment}/`).join('')
  const inboxUrl = `${parsedUrl.origin}/${inboxPath}`
  const match = publicInbox.pages.readUrl(url, { isAnyHost: true, base: inboxSegments })

  if (match?.key === 'message') {
    return { kind: 'message', inboxUrl, messageId: match.values.messageId }
  }

  return { kind: 'inbox', inboxUrl }
}

export const publicInboxHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!isHostOf(url, hosts) && !hasMarker(content, headers, { html: isPublicInboxHtml }, url)) {
      return false
    }

    return getPublicInboxPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getPublicInboxPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const root = page.inboxUrl

    if (page.kind === 'message') {
      const base = getPathSegments(root)
      const rawValues = publicInbox.pages.readUrl(url, { isAnyHost: true, base })?.rawValues
      const values = { root, messageId: page.messageId }

      return [
        pageFeeds.getFeedEntry('thread', { values, rawValues }),
        pageFeeds.getFeedEntry('messages', { values: { root } }),
      ]
    }

    return [pageFeeds.getFeedEntry('messages', { values: { root } })]
  },

  getFeedHint: feeds.getFeedHint,
}
