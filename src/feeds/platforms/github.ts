import { github } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: activity, branch-commits, commits, discussion-category, discussions, file-history, releases, tags, wiki.

const feeds = withHintLabels(github.feeds)

export const githubHandler: PlatformHandler = {
  match: (url) => {
    return github.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = github.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page

    // User or organization profile page: /{owner}. An organization page sits under /orgs/, and
    // its feed is the owner feed.
    if (page.key === 'user') {
      return [feeds.getFeedEntry('activity', { values: { owner: page.values.owner }, rawValues })]
    }

    // Organization discussions page: /orgs/{org}/discussions.
    if (page.key === 'discussions') {
      const { org, category } = page.values

      if (category) {
        return [
          feeds.getFeedEntry('discussions', { values: { org }, rawValues }),
          feeds.getFeedEntry('discussion-category', { values: { org, category }, rawValues }),
        ]
      }

      return [feeds.getFeedEntry('discussions', { values: { org }, rawValues })]
    }

    const params = { owner: page.values.owner, repo: page.values.repo }

    if (page.key === 'repo-wiki') {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('wiki', { values: params, rawValues }),
      ]
    }

    if (page.key === 'repo-discussions' && page.values.category) {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('discussions', { values: params, rawValues }),
        feeds.getFeedEntry('discussion-category', {
          values: {
            ...params,
            category: page.values.category,
          },
          rawValues,
        }),
      ]
    }

    if (page.key === 'repo-discussions') {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('discussions', { values: params, rawValues }),
      ]
    }

    const { branch, path } = page.values

    if (branch && path) {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('file-history', { values: { ...params, branch, path }, rawValues }),
      ]
    }

    if (branch) {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('branch-commits', { values: { ...params, branch }, rawValues }),
      ]
    }

    return [
      feeds.getFeedEntry('releases', { values: params, rawValues }),
      feeds.getFeedEntry('commits', { values: params, rawValues }),
      feeds.getFeedEntry('tags', { values: params, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
