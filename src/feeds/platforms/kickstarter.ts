import { kickstarter } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: updates.
// Handler needed for: projects.

export type KickstarterUrl =
  | { kind: 'project'; creator: string; project: string }
  | { kind: 'page'; name: string }
  | { kind: 'home' }

const feeds = withHintLabels(kickstarter.feeds)

export const parseKickstarterUrl = (url: string): KickstarterUrl | undefined => {
  const page = kickstarter.pages.readUrl(url)

  if (page?.key === 'project') {
    return { kind: 'project', creator: page.values.creator, project: page.values.project }
  }

  if (page?.key === 'page') {
    return { kind: 'page', name: page.values.name }
  }

  if (page?.key !== 'home') {
    return
  }

  return { kind: 'home' }
}

export const kickstarterHandler: PlatformHandler = {
  match: (url) => {
    return parseKickstarterUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseKickstarterUrl(url)

    if (!parsed) {
      return []
    }

    // The new projects feed needs no value from the page, so every page builds it after its own
    // feeds.
    const rawValues = kickstarter.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'project') {
      return [
        feeds.getFeedEntry('updates', {
          values: {
            creator: parsed.creator,
            project: parsed.project,
          },
          rawValues,
        }),
        feeds.getFeedEntry('projects'),
      ]
    }

    if (parsed.kind === 'page') {
      return [
        feeds.getFeedEntry('page', { values: { name: parsed.name }, rawValues }),
        feeds.getFeedEntry('projects'),
      ]
    }

    // Homepage or discover pages - return global new projects feed.
    return [feeds.getFeedEntry('projects')]
  },

  getFeedHint: feeds.getFeedHint,
}
