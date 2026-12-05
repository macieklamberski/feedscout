import { transistor } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type TransistorPage = { kind: 'show'; slug: string }

// The show page links its feed, and the feed slug is not always the subdomain.
const feedSlugRegex = /https:\/\/feeds\.transistor\.fm\/([^/"'?#\s<>&\\]+)/i

const feeds = withHintLabels(transistor.feeds)

export const getTransistorPage = (
  url: string,
  content: string | undefined,
): TransistorPage | undefined => {
  const page = transistor.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'show', slug: content?.match(feedSlugRegex)?.[1] ?? page.values.slug }
}

export const transistorHandler: PlatformHandler = {
  match: (url) => {
    return transistor.pages.readUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getTransistorPage(url, content)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { slug: page.slug } })]
  },

  getFeedHint: feeds.getFeedHint,
}
