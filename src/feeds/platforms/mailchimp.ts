import { mailchimp } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type MailchimpPage = { kind: 'archive' | 'campaign'; userId: string; listId: string }

const feeds = withHintLabels(mailchimp.feeds)

const readListLink = (href: string | undefined): string | undefined => {
  const linkUrl = href ?? ''
  const linked = mailchimp.feeds.readUrl(linkUrl) ?? mailchimp.pages.readUrl(linkUrl)

  if (linked?.key !== 'archive') {
    return
  }

  return linked.values.listId
}

const findListId = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const readLink = createReadLink(url, resolveUrlFn)
  const link = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      readListLink(readLinkAttribute(element, 'href', readLink)) !== undefined
    )
  })

  return readListLink(readLinkAttribute(link, 'href', readLink))
}

export const getMailchimpPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): MailchimpPage | undefined => {
  const page = mailchimp.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'archive') {
    return { kind: 'archive', userId: page.values.userId, listId: page.values.listId }
  }

  // Outside the archive page the id names one campaign, which has no feed. The page links its
  // archive and feed, whose id is the list the campaign went to.
  const listId = findListId(url, content, resolveUrlFn)

  if (!listId) {
    return
  }

  return { kind: 'campaign', userId: page.values.userId, listId }
}

export const mailchimpHandler: PlatformHandler = {
  match: (url) => {
    return mailchimp.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getMailchimpPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const params = {
      userId: page.userId,
      listId: page.listId,
    }

    const rawValues = mailchimp.pages.readUrl(url)?.rawValues

    return [pageFeeds.getFeedEntry('archive', { values: params, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
