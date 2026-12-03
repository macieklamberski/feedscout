import { learnku } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: site.
// Handler needed for: community.

export type LearnkuUrl = { kind: 'community'; community: string } | { kind: 'home' }

const feeds = withHintLabels(learnku.feeds)

export const parseLearnkuUrl = (url: string): LearnkuUrl | undefined => {
  const page = learnku.pages.readUrl(url)

  if (page?.key === 'home') {
    return { kind: 'home' }
  }

  if (page?.key !== 'community') {
    return
  }

  return { kind: 'community', community: page.values.community }
}

export const learnkuHandler: PlatformHandler = {
  match: (url) => {
    return parseLearnkuUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseLearnkuUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'community') {
      return [
        feeds.getFeedEntry('community', {
          values: { community: parsed.community },
          rawValues: learnku.pages.readUrl(url)?.rawValues,
        }),
        feeds.getFeedEntry('site'),
      ]
    }

    return [feeds.getFeedEntry('site')]
  },

  getFeedHint: feeds.getFeedHint,
}
