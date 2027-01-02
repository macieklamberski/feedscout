import { getPathSegments, isHostOf } from 'trousse'
import { publicInbox } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

export type PublicInboxPage =
  | { kind: 'inbox'; base: Array<string> }
  | { kind: 'message'; base: Array<string>; messageId: string }

const hosts = publicInbox.hosts.exact

// The core navigation links help relative to the page, one `../` per level below the inbox root.
const helpLinkRegex = /href="((?:\.\.\/)*)_\/text\/help\/?"/i

const feeds = withHintLabels(publicInbox.feeds)

export const isPublicInboxHtml = (content: string): boolean => {
  return helpLinkRegex.test(content) && content.includes('_/text/color')
}

// A help link holds one `../` per level below the inbox root, so the root is read against the
// page path, which a page without a trailing slash shortens if the link is resolved.
const getInboxSegments = (url: string, content: string | undefined): Array<string> | undefined => {
  if (!content || !isPublicInboxHtml(content)) {
    return
  }

  const segments = getPathSegments(url)
  const upLevels = helpLinkRegex.exec(content)?.[1] ?? ''
  const rootLength = segments.length - upLevels.length / 3

  if (rootLength < 0) {
    return
  }

  return segments.slice(0, rootLength)
}

// A file at the root, such as the list of inboxes, is no inbox, which the table checks.
const readPublicInboxUrl = (url: string, content: string | undefined) => {
  const segments = getInboxSegments(url, content)

  if (segments) {
    return publicInbox.pages.readUrl(url, { isAnyHost: true, base: segments })
  }

  if (isHostOf(url, hosts)) {
    return publicInbox.pages.readUrl(url)
  }
}

export const getPublicInboxPage = (url: string, content?: string): PublicInboxPage | undefined => {
  const page = readPublicInboxUrl(url, content)

  if (!page) {
    return
  }

  // lore.kernel.org names its inbox in the first segment, any other host by the help link.
  const inbox = 'inbox' in page.values ? page.values.inbox : undefined
  const base = inbox ? [inbox] : (page.values.base ?? [])

  if (page.key === 'message') {
    return { kind: 'message', base, messageId: page.values.messageId }
  }

  return { kind: 'inbox', base }
}

export const publicInboxHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!isHostOf(url, hosts) && !hasMarker(content, headers, { html: isPublicInboxHtml })) {
      return false
    }

    return getPublicInboxPage(url, content) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getPublicInboxPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const rawValues = readPublicInboxUrl(url, content)?.rawValues

    if (page.kind === 'message') {
      const values = { base: page.base, messageId: page.messageId }

      return [
        pageFeeds.getFeedEntry('thread', { values, rawValues }),
        pageFeeds.getFeedEntry('messages', { values: { base: page.base } }),
      ]
    }

    return [pageFeeds.getFeedEntry('messages', { values: { base: page.base } })]
  },

  getFeedHint: feeds.getFeedHint,
}
