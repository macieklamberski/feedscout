import { pypi } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(pypi.feeds)

export const pypiHandler: PlatformHandler = {
  match: (url) => {
    return pypi.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = pypi.pages.readUrl(url)

    if (!page) {
      return []
    }

    // Every page links the two site-wide feeds. The feed path answers for any case and any of
    // `-`, `_` and `.` in the project name.
    if (page.key === 'project') {
      return [
        feeds.getFeedEntry('releases', { values: page.values, rawValues: page.rawValues }),
        feeds.getFeedEntry('new-packages'),
        feeds.getFeedEntry('updates'),
      ]
    }

    return [feeds.getFeedEntry('new-packages'), feeds.getFeedEntry('updates')]
  },

  getFeedHint: feeds.getFeedHint,
}
