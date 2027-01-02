import { redcircle } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'

// Discoverability: Discoverable without handler.

export type RedcirclePage = { showUuid: string }

const feeds = withHintLabels(redcircle.feeds)

const findShowUuid = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const page = redcircle.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'show') {
    return page.values.showUuid
  }

  if (!content) {
    return
  }

  // A show or episode page under a slug names the show uuid in its `og:url`.
  const ogUrl = getMetaLink(content, 'og:url', readLink)
  const ogPage = redcircle.pages.readUrl(ogUrl ?? '', { isAnyHost: true })

  if (ogPage?.key !== 'show') {
    return
  }

  return ogPage.values.showUuid
}

const getRedcirclePage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): RedcirclePage | undefined => {
  const showUuid = findShowUuid(url, content, readLink)

  if (!showUuid) {
    return
  }

  return { showUuid }
}

export const redcircleHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content } = context

    return getRedcirclePage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getRedcirclePage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('show', { values: { showUuid: page.showUuid } })]
  },

  getFeedHint: feeds.getFeedHint,
}
