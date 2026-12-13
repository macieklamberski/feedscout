import { redcircle } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type RedcirclePage = { showUuid: string }

const feeds = withHintLabels(redcircle.feeds)

const findShowUuid = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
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
  const ogUrl = getMetaLink(content, 'og:url', createReadLink(url, resolveUrlFn))
  const ogPage = redcircle.pages.readUrl(ogUrl ?? '', { isAnyHost: true })

  if (ogPage?.key !== 'show') {
    return
  }

  return ogPage.values.showUuid
}

const getRedcirclePage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): RedcirclePage | undefined => {
  const showUuid = findShowUuid(url, content, resolveUrlFn)

  if (!showUuid) {
    return
  }

  return { showUuid }
}

export const redcircleHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return getRedcirclePage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getRedcirclePage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('show', { values: { showUuid: page.showUuid } })]
  },

  getFeedHint: feeds.getFeedHint,
}
