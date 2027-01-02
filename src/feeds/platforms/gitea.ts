import { execOn, isHostOf } from 'trousse'
import { gitea } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { hasElementWithId } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: activity.
// Handler needed for: branch-commits, file-history, releases, tags.

export type GiteaUrl =
  | { kind: 'user'; owner: string }
  | { kind: 'repo'; owner: string; repo: string; branchPath?: string }

export type GiteaPage = GiteaUrl & { base: Array<string> }

const hosts = gitea.hosts.exact

const giteaCookieRegex = /(?:^|[;,\s])[\w-]*gitea=/
// The head template prints the window config on every page. Forgejo and Gitea 1.18 to 1.26 write
// it as a script object opening with appUrl, and Gitea 28 as JSON in a script with the id
// global-window-config.
const windowConfigRegex = /window\.config\s*=\s*\{\s*appUrl\s*:/
// Gitea prints the window config as JSON, `"appSubUrl":"/gitea"`, and Forgejo as a script
// object with escaped slashes, `appSubUrl: '\/gitea'`.
const subUrlRegex = /appSubUrl["']?\s*:\s*["']([^"']*)["']/
const escapedSlashRegex = /\\\//g

const feeds = withHintLabels(gitea.feeds)

// Forgejo sets no session cookie for an anonymous visitor, so the page is the only marker it has.
export const isGiteaHtml = (content: string): boolean => {
  return windowConfigRegex.test(content) || hasElementWithId(content, 'global-window-config')
}

export const isGiteaHeaders = (headers: Headers): boolean => {
  return giteaCookieRegex.test(headers.get('set-cookie') ?? '')
}

type GiteaUrlMatch = NonNullable<ReturnType<typeof gitea.pages.readUrl>>

const toGiteaUrl = (page: GiteaUrlMatch): GiteaUrl => {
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

export const parseGiteaUrl = (url: string, base?: string): GiteaUrl | undefined => {
  const page = gitea.pages.readUrl(url, { isAnyHost: true, base })

  if (!page) {
    return
  }

  return toGiteaUrl(page)
}

// An install under a sub-path names it in the window config, and the owner is the segment after it.
export const getGiteaPage = (url: string, content: string | undefined): GiteaPage | undefined => {
  const subPath = execOn(subUrlRegex, content)?.[1]?.replace(escapedSlashRegex, '/') ?? ''
  const page = gitea.pages.readUrl(url, { isAnyHost: true, base: subPath })

  if (!page) {
    return
  }

  return { ...toGiteaUrl(page), base: page.values.base ?? [] }
}

export const giteaHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!getGiteaPage(url, content)) {
      return false
    }

    if (isHostOf(url, hosts)) {
      return true
    }

    return hasMarker(content, headers, { html: isGiteaHtml, headers: isGiteaHeaders })
  },

  resolve: (url, { content } = {}) => {
    const page = getGiteaPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base, owner } = page
    const rawValues = gitea.pages.readUrl(url, { isAnyHost: true, base })?.rawValues

    // User or organization page: codeberg.org/{owner}.
    if (page.kind === 'user') {
      return [
        pageFeeds.getFeedEntry('activity', { values: { base, owner }, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('activity', { values: { base, owner }, rawValues, format: 'rss' }),
      ]
    }

    // Repo page: codeberg.org/{owner}/{repo}.
    const { repo, branchPath } = page

    if (!branchPath) {
      return [
        pageFeeds.getFeedEntry('releases', {
          values: { base, owner, repo },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('releases', {
          values: { base, owner, repo },
          rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('tags', {
          values: { base, owner, repo },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('tags', { values: { base, owner, repo }, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('activity', {
          values: { base, owner, repo },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('activity', {
          values: { base, owner, repo },
          rawValues,
          format: 'rss',
        }),
      ]
    }

    // Branch or file page and its history: {owner}/{repo}/{src|commits}/branch/{branch}/{path}.
    // gitea.com sends an anonymous /rss/branch request to its sign-in page, and Codeberg answers
    // /atom/branch with a cookie challenge, so both are emitted.
    const branchRawValues = { ...rawValues, branch: branchPath, path: rawValues?.branchPath }

    if (branchPath.includes('/')) {
      return [
        pageFeeds.getFeedEntry('file-history', {
          values: { base, owner, repo, path: branchPath.split('/') },
          rawValues: branchRawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('file-history', {
          values: { base, owner, repo, path: branchPath.split('/') },
          rawValues: branchRawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('releases', {
          values: { base, owner, repo },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('releases', {
          values: { base, owner, repo },
          rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('tags', {
          values: { base, owner, repo },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('tags', { values: { base, owner, repo }, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('activity', {
          values: { base, owner, repo },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('activity', {
          values: { base, owner, repo },
          rawValues,
          format: 'rss',
        }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('branch-commits', {
        values: { base, owner, repo, branch: branchPath },
        rawValues: branchRawValues,
        format: 'atom',
      }),
      pageFeeds.getFeedEntry('branch-commits', {
        values: { base, owner, repo, branch: branchPath },
        rawValues: branchRawValues,
        format: 'rss',
      }),
      pageFeeds.getFeedEntry('releases', {
        values: { base, owner, repo },
        rawValues,
        format: 'atom',
      }),
      pageFeeds.getFeedEntry('releases', {
        values: { base, owner, repo },
        rawValues,
        format: 'rss',
      }),
      pageFeeds.getFeedEntry('tags', { values: { base, owner, repo }, rawValues, format: 'atom' }),
      pageFeeds.getFeedEntry('tags', { values: { base, owner, repo }, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('activity', {
        values: { base, owner, repo },
        rawValues,
        format: 'atom',
      }),
      pageFeeds.getFeedEntry('activity', {
        values: { base, owner, repo },
        rawValues,
        format: 'rss',
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
