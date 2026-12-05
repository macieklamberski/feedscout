import { qiita } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: organization, posts, tag.
// Handler needed for: popular, zine.

export type QiitaUrl =
  | { kind: 'tag'; tag: string }
  | { kind: 'organization'; organization: string }
  | { kind: 'popularItems' }
  | { kind: 'officialColumns' }
  | { kind: 'user'; username: string }

const feeds = withHintLabels(qiita.feeds)

export const parseQiitaUrl = (url: string): QiitaUrl | undefined => {
  const page = qiita.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  if (page.key === 'organization') {
    return { kind: 'organization', organization: page.values.organization }
  }

  if (page.key === 'user') {
    return { kind: 'user', username: page.values.username }
  }

  return { kind: page.key }
}

export const qiitaHandler: PlatformHandler = {
  match: (url) => {
    return parseQiitaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseQiitaUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = qiita.pages.readUrl(url)?.rawValues

    // The popular items and Qiita Zine feeds need no value from the page, so every page builds them
    // after its own feeds.
    if (parsed.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues }),
        feeds.getFeedEntry('popular'),
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'organization') {
      return [
        feeds.getFeedEntry('organization', {
          values: { organization: parsed.organization },
          rawValues,
        }),
        feeds.getFeedEntry('popular'),
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'popularItems') {
      return [
        feeds.getFeedEntry('popular'),
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'officialColumns') {
      return [
        feeds.getFeedEntry('zine', { format: 'rss' }),
        feeds.getFeedEntry('zine', { format: 'atom' }),
        feeds.getFeedEntry('popular'),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values: { username: parsed.username }, rawValues }),
      feeds.getFeedEntry('popular'),
      feeds.getFeedEntry('zine', { format: 'rss' }),
      feeds.getFeedEntry('zine', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
