import { parseUrl } from 'trousse'
import { jira } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: issue, project, site.

const trailingSlashRegex = /\/$/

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
  baseUrl: string
  isCloud: boolean
  projectKey?: string
  issueNumber?: string
}

const getJiraPage = (url: string, content: string | undefined): JiraPage | undefined => {
  const parsedUrl = parseUrl(url)
  const page = jira.pages.readUrl(url, { isAnyHost: true })

  if (!parsedUrl || !page || page.key === 'confluence') {
    return
  }

  const contextPath = getMetaContent(content ?? '', 'ajs-context-path') ?? ''
  const isPathKey = page.key === 'issue' || page.key === 'project'

  return {
    baseUrl: `${parsedUrl.origin}${contextPath}`.replace(trailingSlashRegex, ''),
    isCloud: jira.pages.readUrl(url)?.key === 'cloud',
    projectKey: isPathKey ? page.values.key : getMetaContent(content ?? '', 'ajs-project-key'),
    issueNumber: page.key === 'issue' ? page.values.number : undefined,
  }
}

export const jiraHandler: PlatformHandler = {
  match: (url, content, headers) => {
    const page = jira.pages.readUrl(url, { isAnyHost: true })

    if (!page || page.key === 'confluence') {
      return false
    }

    if (jira.pages.readUrl(url)?.key === 'cloud') {
      return true
    }

    if (!hasMarker(content, headers, { html: isJiraHtml }, url)) {
      return false
    }

    return jiraPageKeys.includes(page.key)
  },

  resolve: (url, content) => {
    const jiraPage = getJiraPage(url, content)
    const page = feeds.forSite(url)

    if (!jiraPage || !page) {
      return []
    }

    const { baseUrl, isCloud, projectKey, issueNumber } = jiraPage
    // A cloud site serves from its origin.
    const root = isCloud ? undefined : baseUrl
    if (issueNumber) {
      return [
        page.getFeedEntry('issue', {
          values: { root, key: projectKey, number: issueNumber },
          format: 'rss',
        }),
        page.getFeedEntry('project', { values: { root, key: projectKey } }),
        page.getFeedEntry('site', { values: { root } }),
      ]
    }

    if (projectKey) {
      return [
        page.getFeedEntry('project', { values: { root, key: projectKey } }),
        page.getFeedEntry('site', { values: { root } }),
      ]
    }

    return [page.getFeedEntry('site', { values: { root } })]
  },

  getFeedHint: feeds.getFeedHint,
}
