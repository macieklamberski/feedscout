import { buttondown } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type ButtondownUrl = { kind: 'newsletter'; username: string }

const feeds = withHintLabels(buttondown.feeds)

export const parseButtondownUrl = (url: string): ButtondownUrl | undefined => {
  const page = buttondown.pages.readUrl(url)

  if (page?.key !== 'newsletter') {
    return
  }

  return { kind: 'newsletter', username: page.values.username }
}

export const buttondownHandler: PlatformHandler = {
  match: (url) => {
    return parseButtondownUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseButtondownUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = buttondown.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('newsletter', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
