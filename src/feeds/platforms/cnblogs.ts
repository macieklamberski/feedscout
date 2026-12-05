import { cnblogs } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type CnblogsUrl = { kind: 'blog'; username: string }

const feeds = withHintLabels(cnblogs.feeds)

export const parseCnblogsUrl = (url: string): CnblogsUrl | undefined => {
  const page = cnblogs.pages.readUrl(url)

  // A dotted segment such as skins.aspx is a file of the site.
  if (page?.key !== 'blog' || page.values.username.includes('.')) {
    return
  }

  return { kind: 'blog', username: page.values.username }
}

export const cnblogsHandler: PlatformHandler = {
  match: (url) => {
    return parseCnblogsUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseCnblogsUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = cnblogs.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('posts', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
