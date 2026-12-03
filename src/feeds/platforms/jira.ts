import { parseUrl } from 'trousse'
import { jira } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  getMetaContent,
  getTenantSubdomain,
  hasMarker,
  hasMetaContent,
} from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: issue, project, site.

const domains = jira.hosts.tenant

// Data Center installs sit under a context path such as `/jira`, so none of
// these can anchor at the start of the pathname.
const issueRegex = /\/browse\/([A-Za-z][A-Za-z0-9_]+)-\d+/i
const issueNumberRegex = /\/browse\/[A-Za-z][A-Za-z0-9_]+-(\d+)/i
const projectRegex = /\/projects\/([A-Za-z][A-Za-z0-9_]+)(?:\/(?!repos\b)|$)/i
const jiraPathRegex = /\/(?:jira|secure|issues)(?:\/|$)/i
const trailingSlashRegex = /\/$/
const confluencePathRegex = /^\/wiki(?:\/|$)/i

const feeds = withHintLabels(jira.feeds)

const isCloudHost = (url: string): boolean => {
  return getTenantSubdomain(url, domains) !== undefined
}

const isJiraPath = (pathname: string): boolean => {
  return issueRegex.test(pathname) || projectRegex.test(pathname) || jiraPathRegex.test(pathname)
}

// Atlassian's other products print the same `ajs-*` metas, so the application name decides.
export const isJiraHtml = (content: string): boolean => {
  return (
    Boolean(getMetaContent(content, 'ajs-base-url')) &&
    hasMetaContent(content, 'application-name', 'JIRA')
  )
}

export type JiraPage = {
  baseUrl: string
  tenant?: string
  projectKey?: string
  issueNumber?: string
}

const getJiraPage = (url: string, content: string | undefined): JiraPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || confluencePathRegex.test(parsedUrl.pathname)) {
    return
  }

  const { origin, pathname } = parsedUrl

  const contextPath = getMetaContent(content ?? '', 'ajs-context-path') ?? ''
  const pathKey = pathname.match(issueRegex)?.[1] ?? pathname.match(projectRegex)?.[1]

  return {
    baseUrl: `${origin}${contextPath}`.replace(trailingSlashRegex, ''),
    tenant: getTenantSubdomain(url, domains),
    projectKey: pathKey ?? getMetaContent(content ?? '', 'ajs-project-key'),
    issueNumber: pathname.match(issueNumberRegex)?.[1],
  }
}

export const jiraHandler: PlatformHandler = {
  match: (url, content, headers) => {
    const parsedUrl = parseUrl(url)

    if (!parsedUrl || confluencePathRegex.test(parsedUrl.pathname)) {
      return false
    }

    if (isCloudHost(url)) {
      return true
    }

    if (!hasMarker(content, headers, { html: isJiraHtml })) {
      return false
    }

    return isJiraPath(parsedUrl.pathname)
  },

  resolve: (url, content) => {
    const jiraPage = getJiraPage(url, content)
    const page = feeds.forSite(url)

    if (!jiraPage || !page) {
      return []
    }

    const { baseUrl, tenant, projectKey, issueNumber } = jiraPage
    // A cloud site serves from its origin.
    const root = tenant ? undefined : baseUrl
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
