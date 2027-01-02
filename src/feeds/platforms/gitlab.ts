import { gitlab } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: branch-commits, topic.
// Handler needed for: activity, issues, merge-requests, releases, tags.

export type GitlabUrl =
  | { kind: 'namespace'; namespace: string }
  | { kind: 'project'; namespace: string; projectPath: string; branch?: string }
  | { kind: 'topic'; topic: string }

const feeds = withHintLabels(gitlab.feeds)

// Every GitLab page prints its frontend config through the gon gem and loads its bundles from
// /assets/webpack/. The og:site_name is operator-set text, which any page can carry.
export const isGitlabHtml = (content: string): boolean => {
  return content.includes('window.gon={}') && content.includes('/assets/webpack/')
}

export const isGitlabHeaders = (headers: Headers): boolean => {
  return headers.has('x-gitlab-meta')
}

export const parseGitlabUrl = (url: string): GitlabUrl | undefined => {
  const page = gitlab.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  // A group or user page and its tabs sit under /groups/ or /users/, before the account name.
  if (page.key === 'group') {
    return { kind: 'namespace', namespace: page.values.group.join('/') }
  }

  if (page.key === 'user') {
    return { kind: 'namespace', namespace: page.values.user }
  }

  if (page.key === 'namespace') {
    return { kind: 'namespace', namespace: page.values.namespace }
  }

  if (page.key === 'topic') {
    return { kind: 'topic', topic: page.values.topic }
  }

  // A key with neither a namespace nor a project, such as `platform`, names no page with feeds.
  if (page.key !== 'project' && page.key !== 'branch') {
    return
  }

  const [namespace] = page.values.project
  const projectPath = page.values.project.join('/')

  // Branch commits or tree page: .../-/(commits|tree)/{branch}.
  if (page.key === 'branch') {
    return { kind: 'project', namespace, projectPath, branch: page.values.branch }
  }

  return { kind: 'project', namespace, projectPath }
}

export const gitlabHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!parseGitlabUrl(url)) {
      return false
    }

    const ownPage = gitlab.pages.readUrl(url)

    // GitLab's own subdomains, such as about.gitlab.com, are its marketing and docs sites.
    if (ownPage) {
      return ownPage.key !== 'platform'
    }

    return hasMarker(content, headers, { html: isGitlabHtml, headers: isGitlabHeaders })
  },

  resolve: (url) => {
    const parsed = parseGitlabUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = gitlab.pages.readUrl(url)?.rawValues

    // User or group page: gitlab.com/{namespace}.
    if (parsed.kind === 'namespace') {
      return [
        page.getFeedEntry('activity', {
          values: { path: parsed.namespace.split('/') },
          rawValues: { path: rawValues?.group ?? rawValues?.user ?? rawValues?.namespace },
        }),
      ]
    }

    // Topic page: gitlab.com/explore/projects/topics/{topic}.
    if (parsed.kind === 'topic') {
      return [page.getFeedEntry('topic', { values: { topic: parsed.topic }, rawValues })]
    }

    // Project page: gitlab.com/{group}/{subgroup...}/{project}.
    const project = parsed.projectPath.split('/')
    const { branch } = parsed
    const projectRawValues = { ...rawValues, path: rawValues?.project }

    if (branch) {
      return [
        page.getFeedEntry('branch-commits', { values: { project, branch }, rawValues }),
        page.getFeedEntry('releases', { values: { project }, rawValues }),
        page.getFeedEntry('tags', { values: { project }, rawValues }),
        page.getFeedEntry('issues', { values: { project }, rawValues }),
        page.getFeedEntry('merge-requests', { values: { project }, rawValues }),
        page.getFeedEntry('activity', { values: { path: project }, rawValues: projectRawValues }),
      ]
    }

    return [
      page.getFeedEntry('releases', { values: { project }, rawValues }),
      page.getFeedEntry('tags', { values: { project }, rawValues }),
      page.getFeedEntry('issues', { values: { project }, rawValues }),
      page.getFeedEntry('merge-requests', { values: { project }, rawValues }),
      page.getFeedEntry('activity', { values: { path: project }, rawValues: projectRawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
