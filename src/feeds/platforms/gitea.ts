import { isHostOf, parseUrl } from 'trousse'
import { gitea } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: activity.
// Handler needed for: branch-commits, file-history, releases, tags.

export type GiteaUrl =
  | { kind: 'user'; owner: string }
  | { kind: 'repo'; owner: string; repo: string; branchPath?: string }

export type GiteaPage = GiteaUrl & { root: string }

const hosts = gitea.hosts.exact

const giteaCookieRegex = /(?:^|[;,\s])[\w-]*gitea=/
// Gitea prints the window config as JSON, `"appSubUrl":"/gitea"`, and Forgejo as a script
// object with escaped slashes, `appSubUrl: '\/gitea'`.
const subUrlRegex = /appSubUrl["']?\s*:\s*["']([^"']*)["']/
const escapedSlashRegex = /\\\//g

const feeds = withHintLabels(gitea.feeds)

export const isGiteaHeaders = (headers: Headers): boolean => {
  return giteaCookieRegex.test(headers.get('set-cookie') ?? '')
}

export const parseGiteaUrl = (url: string): GiteaUrl | undefined => {
  const page = gitea.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  if (page.key === 'user') {
    return { kind: 'user', owner: page.values.owner }
  }

  // A branch name can contain a slash, as in v11.0/forgejo, and only Gitea knows where it ends,
  // so splitting the branch from the file path here breaks the feed URL.
  const { owner, repo, branchPath } = page.values

  if (branchPath && branchPath.length > 0) {
    return { kind: 'repo', owner, repo, branchPath: branchPath.join('/') }
  }

  return { kind: 'repo', owner, repo }
}

// An install under a sub-path names it in the window config, and the owner is the segment after it.
export const getGiteaPage = (url: string, content: string | undefined): GiteaPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const subPath = content?.match(subUrlRegex)?.[1]?.replace(escapedSlashRegex, '/') ?? ''

  if (!parsedUrl.pathname.startsWith(`${subPath}/`)) {
    return
  }

  const parsed = parseGiteaUrl(`${parsedUrl.origin}${parsedUrl.pathname.slice(subPath.length)}`)

  if (!parsed) {
    return
  }

  return { ...parsed, root: `${parsedUrl.origin}${subPath}` }
}

export const giteaHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!getGiteaPage(url, content)) {
      return false
    }

    if (isHostOf(url, hosts)) {
      return true
    }

    if (headers && isGiteaHeaders(headers)) {
      return true
    }

    return false
  },

  resolve: (url, content) => {
    const page = getGiteaPage(url, content)

    if (!page) {
      return []
    }

    const { root, owner } = page
    const rawValues = gitea.pages.readUrl(url, { isAnyHost: true })?.rawValues

    // User or organization page: codeberg.org/{owner}.
    if (page.kind === 'user') {
      return [
        feeds.getFeedEntry('activity', { values: { root, owner }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('activity', { values: { root, owner }, rawValues, format: 'rss' }),
      ]
    }

    // Repo page: codeberg.org/{owner}/{repo}.
    const { repo, branchPath } = page

    if (!branchPath) {
      return [
        feeds.getFeedEntry('releases', {
          values: { root, owner, repo },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('releases', { values: { root, owner, repo }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('tags', { values: { root, owner, repo }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('tags', { values: { root, owner, repo }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('activity', {
          values: { root, owner, repo },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('activity', { values: { root, owner, repo }, rawValues, format: 'rss' }),
      ]
    }

    // Branch or file page and its history: {owner}/{repo}/{src|commits}/branch/{branch}/{path}.
    // gitea.com sends an anonymous /rss/branch request to its sign-in page, and Codeberg answers
    // /atom/branch with a cookie challenge, so both are emitted.
    const branchRawValues = { ...rawValues, branch: branchPath, path: rawValues?.branchPath }

    if (branchPath.includes('/')) {
      return [
        feeds.getFeedEntry('file-history', {
          values: { root, owner, repo, path: branchPath.split('/') },
          rawValues: branchRawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('file-history', {
          values: { root, owner, repo, path: branchPath.split('/') },
          rawValues: branchRawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('releases', {
          values: { root, owner, repo },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('releases', { values: { root, owner, repo }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('tags', { values: { root, owner, repo }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('tags', { values: { root, owner, repo }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('activity', {
          values: { root, owner, repo },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('activity', { values: { root, owner, repo }, rawValues, format: 'rss' }),
      ]
    }

    return [
      feeds.getFeedEntry('branch-commits', {
        values: { root, owner, repo, branch: branchPath },
        rawValues: branchRawValues,
        format: 'atom',
      }),
      feeds.getFeedEntry('branch-commits', {
        values: { root, owner, repo, branch: branchPath },
        rawValues: branchRawValues,
        format: 'rss',
      }),
      feeds.getFeedEntry('releases', { values: { root, owner, repo }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('releases', { values: { root, owner, repo }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('tags', { values: { root, owner, repo }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('tags', { values: { root, owner, repo }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('activity', { values: { root, owner, repo }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('activity', { values: { root, owner, repo }, rawValues, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
