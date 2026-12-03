import { writeas } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type WriteasUrl =
  | { kind: 'tag'; username: string; tag: string }
  | { kind: 'blog'; username: string }

const feeds = withHintLabels(writeas.feeds)

export const parseWriteasUrl = (url: string): WriteasUrl | undefined => {
  const page = writeas.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'tag') {
    return { kind: 'tag', username: page.values.username, tag: page.values.tag }
  }

  return { kind: 'blog', username: page.values.username }
}

export const writeasHandler: PlatformHandler = {
  match: (url) => {
    return parseWriteasUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseWriteasUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = writeas.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', {
          values: { username: parsed.username, tag: parsed.tag },
          rawValues,
        }),
        feeds.getFeedEntry('blog', { values: { username: parsed.username }, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('blog', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
