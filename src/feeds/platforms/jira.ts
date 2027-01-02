import { jira } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { getMetaContent, hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: issue, project, site.

// The page kinds a Jira install serves, so a page there is Jira's.
const jiraPageKeys = ['issue', 'project', 'app']

const feeds = withHintLabels(jira.feeds)

// Atlassian's other products print the same `ajs-*` metas, so the application name decides.
export const isJiraHtml = (content: string): boolean => {
  return (
    Boolean(getMetaContent(content, 'ajs-base-url')) &&
    hasMetaContent(content, 'application-name', 'JIRA')
  )
}

export type JiraPage = {
  base: string
  isCloud: boolean
  projectKey?: string
  issueNumber?: string
}

// Without `isAnyHost` the page table reads only Atlassian's cloud hosts.
const isCloudUrl = (url: string): boolean => {
  return jira.pages.readUrl(url) !== undefined
}

const getJiraPage = (url: string, content: string | undefined): JiraPage | undefined => {
  const page = jira.pages.readUrl(url, { isAnyHost: true })

  if (!page || page.key === 'confluence') {
    return
  }

  const isPathKey = page.key === 'issue' || page.key === 'project'

  return {
    base: getMetaContent(content ?? '', 'ajs-context-path') ?? '',
    isCloud: isCloudUrl(url),
    projectKey: isPathKey ? page.values.key : getMetaContent(content ?? '', 'ajs-project-key'),
    issueNumber: page.key === 'issue' ? page.values.number : undefined,
  }
}

export const jiraHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    const page = jira.pages.readUrl(url, { isAnyHost: true })

    if (!page || page.key === 'confluence') {
      return false
    }

    if (isCloudUrl(url)) {
      return true
    }

    if (!hasMarker(content, headers, { html: isJiraHtml })) {
      return false
    }

    return jiraPageKeys.includes(page.key)
  },

  resolve: (url, { content } = {}) => {
    const jiraPage = getJiraPage(url, content)
    const page = feeds.forSite(url)

    if (!jiraPage || !page) {
      return []
    }

    const { isCloud, projectKey, issueNumber } = jiraPage
    // A cloud site serves from its origin.
    const base = isCloud ? undefined : jiraPage.base

    if (issueNumber) {
      return [
        page.getFeedEntry('issue', {
          values: { base, key: projectKey, number: issueNumber },
          format: 'rss',
        }),
        page.getFeedEntry('project', { values: { base, key: projectKey } }),
        page.getFeedEntry('site', { values: { base } }),
      ]
    }

    if (projectKey) {
      return [
        page.getFeedEntry('project', { values: { base, key: projectKey } }),
        page.getFeedEntry('site', { values: { base } }),
      ]
    }

    return [page.getFeedEntry('site', { values: { base } })]
  },

  getFeedHint: feeds.getFeedHint,
}
