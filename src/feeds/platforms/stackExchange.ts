import { getAnyOf } from 'trousse'
import { stackExchange } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: question.
// Handler needed for: collective, newest, tag, user.

export type StackExchangeUrl =
  | { kind: 'tag'; tag: string; sort?: string }
  | { kind: 'question'; questionId: string }
  | { kind: 'user'; userId: string }
  | { kind: 'collective'; collective: string }
  | { kind: 'home' }

// Sort values accepted by feeds.tag. Documented at api.stackexchange.com.
const validSorts = ['newest', 'active', 'votes', 'creation', 'hot', 'week', 'month']

const feeds = withHintLabels(stackExchange.feeds)

// The network host serves only the network-wide feed and tag sets, so the table reads only its
// home page.
export const parseStackExchangeUrl = (url: string): StackExchangeUrl | undefined => {
  const page = stackExchange.pages.readUrl(url)

  if (page?.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag, sort: getAnyOf(page.values.sort, validSorts) }
  }

  if (page?.key === 'question') {
    return { kind: 'question', questionId: page.values.questionId }
  }

  if (page?.key === 'user') {
    return { kind: 'user', userId: page.values.userId }
  }

  if (page?.key === 'collective') {
    return { kind: 'collective', collective: page.values.collective }
  }

  if (page?.key === 'home') {
    return { kind: 'home' }
  }
}

export const stackExchangeHandler: PlatformHandler = {
  match: (url) => {
    return parseStackExchangeUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseStackExchangeUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // The newest questions feed needs no value from the page, so every page builds it after its own
    // feeds.
    if (parsed.kind === 'tag') {
      return [
        page.getFeedEntry('tag', {
          values: { tag: parsed.tag, sort: parsed.sort },
          rawValues: stackExchange.pages.readUrl(url)?.rawValues,
        }),
        page.getFeedEntry('newest'),
      ]
    }

    if (parsed.kind === 'question') {
      return [
        page.getFeedEntry('question', { values: { questionId: parsed.questionId } }),
        page.getFeedEntry('newest'),
      ]
    }

    if (parsed.kind === 'user') {
      return [
        page.getFeedEntry('user', { values: { userId: parsed.userId } }),
        page.getFeedEntry('newest'),
      ]
    }

    if (parsed.kind === 'collective') {
      return [
        page.getFeedEntry('collective', {
          values: { collective: parsed.collective },
          rawValues: stackExchange.pages.readUrl(url)?.rawValues,
        }),
        page.getFeedEntry('newest'),
      ]
    }

    return [page.getFeedEntry('newest')]
  },

  getFeedHint: feeds.getFeedHint,
}
