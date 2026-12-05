import { mailArchive } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: list.

export type MailArchiveUrl = { kind: 'list'; list: string }

const feeds = withHintLabels(mailArchive.feeds)

export const parseMailArchiveUrl = (url: string): MailArchiveUrl | undefined => {
  const list = mailArchive.pages.readUrl(url)?.values.list

  // A list is archived under its posting address, so the site's own pages carry no `@`.
  if (!list?.includes('@')) {
    return
  }

  return { kind: 'list', list }
}

export const mailArchiveHandler: PlatformHandler = {
  match: (url) => {
    return parseMailArchiveUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseMailArchiveUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsed || !pageFeeds) {
      return []
    }

    const values = { list: parsed.list }
    const rawValues = mailArchive.pages.readUrl(url)?.rawValues

    return [
      pageFeeds.getFeedEntry('list', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('list', { values, rawValues, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
