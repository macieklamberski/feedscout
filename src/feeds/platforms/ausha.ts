import { ausha } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findTextUrlValue } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: podcast.

export type AushaPage = { kind: 'show'; feedId: string }

const feeds = withHintLabels(ausha.feeds)

export const getAushaPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): AushaPage | undefined => {
  // The feed id is opaque: show and episode pages carry it only in the markup.
  const feedId = findTextUrlValue(
    content,
    (href) => ausha.feeds.readUrl(href)?.values.feedId,
    resolveUrlFn,
  )

  if (!ausha.pages.readUrl(url) || !feedId) {
    return
  }

  return { kind: 'show', feedId }
}

export const aushaHandler: PlatformHandler = {
  match: (url) => {
    return ausha.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getAushaPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { feedId: page.feedId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
