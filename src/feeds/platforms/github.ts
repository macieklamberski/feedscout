import { github } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: activity, branch-commits, commits, discussion-category, discussions, file-history, releases, tags, wiki.

export type GithubUrl =
  | { kind: 'user'; owner: string }
  | {
      kind: 'repo'
      owner: string
      repo: string
      section?: 'wiki' | 'discussions'
      discussionCategory?: string
      branch?: string
      file?: { branch: string; path: string }
    }
  | { kind: 'discussions'; org: string; discussionCategory?: string }

const feeds = withHintLabels(github.feeds)

export const parseGithubUrl = (url: string): GithubUrl | undefined => {
  const page = github.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'discussions') {
    return { kind: 'discussions', org: page.values.org, discussionCategory: page.values.category }
  }

  // An organization page sits under /orgs/, and its feed is the owner feed.
  if (page.key === 'user') {
    return { kind: 'user', owner: page.values.owner }
  }

  const { owner, repo } = page.values

  if (page.key === 'repo-wiki') {
    return { kind: 'repo', owner, repo, section: 'wiki' }
  }

  if (page.key === 'repo-discussions') {
    return {
      kind: 'repo',
      owner,
      repo,
      section: 'discussions',
      discussionCategory: page.values.category,
    }
  }

  const { branch, path } = page.values

  if (branch && path) {
    return { kind: 'repo', owner, repo, file: { branch, path: path.join('/') } }
  }

  return { kind: 'repo', owner, repo, branch }
}

export const githubHandler: PlatformHandler = {
  match: (url) => {
    return parseGithubUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseGithubUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = github.pages.readUrl(url)?.rawValues

    // User or organization profile page: /{owner}.
    if (parsed.kind === 'user') {
      return [feeds.getFeedEntry('activity', { values: { owner: parsed.owner }, rawValues })]
    }

    // Organization discussions page: /orgs/{org}/discussions.
    if (parsed.kind === 'discussions') {
      const { org, discussionCategory } = parsed

      if (discussionCategory) {
        return [
          feeds.getFeedEntry('discussions', { values: { org }, rawValues }),
          feeds.getFeedEntry('discussion-category', {
            values: { org, category: discussionCategory },
            rawValues,
          }),
        ]
      }

      return [feeds.getFeedEntry('discussions', { values: { org }, rawValues })]
    }

    const { owner, repo, section, discussionCategory, branch, file } = parsed
    const params = { owner, repo }

    if (section === 'wiki') {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('wiki', { values: params, rawValues }),
      ]
    }

    if (section === 'discussions' && discussionCategory) {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('discussions', { values: params, rawValues }),
        feeds.getFeedEntry('discussion-category', {
          values: {
            ...params,
            category: discussionCategory,
          },
          rawValues,
        }),
      ]
    }

    if (section === 'discussions') {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('discussions', { values: params, rawValues }),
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

    if (file) {
      return [
        feeds.getFeedEntry('releases', { values: params, rawValues }),
        feeds.getFeedEntry('commits', { values: params, rawValues }),
        feeds.getFeedEntry('tags', { values: params, rawValues }),
        feeds.getFeedEntry('file-history', {
          values: {
            ...params,
            branch: file.branch,
            path: file.path.split('/'),
          },
          rawValues,
        }),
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
