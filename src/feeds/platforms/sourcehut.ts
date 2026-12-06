import { isAnyOf } from 'trousse'
import { sourcehut } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: commits, refs.

export const hosts = sourcehut.hosts.exact

const feeds = withHintLabels(sourcehut.feeds)

export const sourcehutHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(sourcehut.pages.readUrl(url)?.key, ['repo', 'project'])
  },

  resolve: (url) => {
    const page = sourcehut.pages.readUrl(url)

    if (page?.key === 'project') {
      return [feeds.getFeedEntry('project', { values: page.values, rawValues: page.rawValues })]
    }

    if (page?.key !== 'repo') {
      return []
    }

    return [
      feeds.getFeedEntry('commits', { values: page.values, rawValues: page.rawValues }),
      feeds.getFeedEntry('refs', { values: page.values, rawValues: page.rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
