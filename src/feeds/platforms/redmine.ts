import {
  encodePathSegment,
  execOn,
  getPathSegments,
  isAnyOf,
  isPresent,
  isString,
  parseUrl,
} from 'trousse'
import { redmine } from 'urlatlas'
import type { DiscoverUriEntry, ResolveUrlFn } from '../../common/types.js'
import { type PlatformFeedParams, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findDescendant,
  findElement,
  findElements,
  getCookieNames,
  getMetaContent,
  hasClass,
  hasMarker,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: board, issue, project-activity, revisions.
// Handler needed for: activity, issues, news, project-issues, project-news, projects.

export type RedminePage = (
  | { kind: 'home' }
  | { kind: 'projects' }
  | { kind: 'issues'; project?: string }
  | { kind: 'issue'; issueId: string }
  | { kind: 'user'; userId: string }
  | { kind: 'news'; project?: string }
  | { kind: 'activity'; project?: string }
  | { kind: 'project'; project: string; hasIssues: boolean; hasNews: boolean }
  | { kind: 'board'; project: string; boardId: string }
  | { kind: 'repository'; project: string; repository: string }
) & { base: Array<string>; alternateHrefs: Array<string>; project?: string }

type RedmineFeedKey = Parameters<typeof feeds.getFeedUrl>[0]

const poweredByRegex = /Powered by <a\s[^<>]*href="https?:\/\/www\.redmine\.org\/"/
const projectClassRegex = /(?:^|\s)project-(\S+)/
const schemeRegex = /^https?:/
// The pages of a project, which an anonymous reader sees only for a public project.
const projectKeys = [
  'project',
  'project-issues',
  'project-news',
  'project-activity',
  'board',
  'repository',
  'issue',
]

const feeds = withHintLabels(redmine.feeds)

// The core layout prints the footer link, and Bitnami stacks swap it for their own, which
// still keep the description meta.
export const isRedmineHtml = (content: string): boolean => {
  return poweredByRegex.test(content) || getMetaContent(content, 'description') === 'Redmine'
}

export const isRedmineHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('_redmine_session')
}

// The top menu's home link names the install root, which can be a sub-path such as /redmine.
const getBase = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): Array<string> => {
  const homeLink = findElement(content, (element) => {
    return element.name === 'a' && hasClass(element, 'home')
  })

  const readLink = createReadLink(url, resolveUrlFn)
  const homeUrl = readLinkAttribute(homeLink, 'href', readLink) ?? readLink('/')

  return getPathSegments(parseUrl(homeUrl) ?? '')
}

const readRevisionsRepository = (
  href: string | undefined,
  base: Array<string>,
): string | undefined => {
  const feed = redmine.feeds.readUrl(href ?? '', { isAnyHost: true, base })

  if (feed?.key !== 'revisions') {
    return
  }

  // The repository is read from page markup, and a feed path can encode a `/` in it.
  return encodePathSegment(feed.values.repository)
}

// The bare repository page names its default repository only in its own feed links.
const findRepository = (
  url: string,
  content: string | undefined,
  base: Array<string>,
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const readLink = createReadLink(url, resolveUrlFn)
  const feedLink = findElement(content, (element) => {
    return readRevisionsRepository(readLinkAttribute(element, 'href', readLink), base) !== undefined
  })

  return readRevisionsRepository(readLinkAttribute(feedLink, 'href', readLink), base)
}

// The project menu lists a module only when it is on and the reader may see it, and the feed of a
// module that is off answers 403 or the sign-in page. A theme without the menu keeps every feed.
const hasMenuItem = (content: string | undefined, name: string): boolean => {
  const mainMenu = findElement(content, (element) => element.attribs.id === 'main-menu')

  if (!mainMenu) {
    return true
  }

  return findDescendant(mainMenu, (element) => hasClass(element, name)) !== undefined
}

const getAlternateHrefs = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): Array<string> => {
  const readLink = createReadLink(url, resolveUrlFn)
  const links = findElements(content ?? '', (element) => {
    return element.name === 'link' && element.attribs.rel === 'alternate'
  })

  return links.map((link) => readLinkAttribute(link, 'href', readLink)).filter(isPresent)
}

// Redmine spells an alternate link from the request it sees, so an install behind a TLS proxy
// links http feeds from an https page.
const getAlternateSpelling = (uri: string, alternateHrefs: Array<string>): string => {
  const address = uri.replace(schemeRegex, '')

  return alternateHrefs.find((href) => href.replace(schemeRegex, '') === address) ?? uri
}

const withAlternateSpelling = (
  entry: DiscoverUriEntry | undefined,
  alternateHrefs: Array<string>,
): DiscoverUriEntry | undefined => {
  if (!entry || !isString(entry.uri)) {
    return entry
  }

  return { ...entry, uri: getAlternateSpelling(entry.uri, alternateHrefs) }
}

export const getRedminePage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): RedminePage | undefined => {
  const body = findElement(content, (element) => element.name === 'body')

  // A private project redirects an anonymous reader to the sign-in page.
  if (hasClass(body, 'controller-account')) {
    return
  }

  // Redmine renders a 403 or 404 inside its layout, with the reason in this paragraph.
  const errorExplanation = findElement(content, (element) => {
    return element.name === 'p' && element.attribs.id === 'errorExplanation'
  })

  if (errorExplanation) {
    return
  }

  // Redmine prints the project identifier as a body class only when the reader may see the
  // project, so a missing or private project leaves it out.
  const classProject = execOn(projectClassRegex, body?.attribs.class)?.[1]
  // The class is page markup, which can hold a `/`.
  const project = classProject ? encodePathSegment(classProject) : undefined
  const base = getBase(url, content, resolveUrlFn)
  const alternateHrefs = getAlternateHrefs(url, content, resolveUrlFn)
  const read = redmine.pages.readUrl(url, { isAnyHost: true, base })

  if (!project && isAnyOf(read?.key, projectKeys)) {
    return
  }

  if (read?.key === 'project-issues') {
    return { kind: 'issues', base, alternateHrefs, project }
  }

  if (read?.key === 'project-news') {
    return { kind: 'news', base, alternateHrefs, project }
  }

  if (read?.key === 'project-activity') {
    return { kind: 'activity', base, alternateHrefs, project }
  }

  if (read?.key === 'board' && project) {
    return { kind: 'board', base, alternateHrefs, project, boardId: read.values.boardId }
  }

  const repository = findRepository(url, content, base, resolveUrlFn)

  if (read?.key === 'repository' && project && repository) {
    return { kind: 'repository', base, alternateHrefs, project, repository }
  }

  if (read?.key === 'issue') {
    return { kind: 'issue', base, alternateHrefs, issueId: read.values.issueId }
  }

  if (read?.key === 'user') {
    return { kind: 'user', base, alternateHrefs, userId: read.values.userId }
  }

  if (read?.key === 'projects') {
    return { kind: 'projects', base, alternateHrefs }
  }

  if (read?.key === 'issues') {
    return { kind: 'issues', base, alternateHrefs }
  }

  if (read?.key === 'news') {
    return { kind: 'news', base, alternateHrefs }
  }

  if (read?.key === 'activity') {
    return { kind: 'activity', base, alternateHrefs }
  }

  if (project) {
    return {
      kind: 'project',
      base,
      alternateHrefs,
      project,
      hasIssues: hasMenuItem(content, 'issues'),
      hasNews: hasMenuItem(content, 'news'),
    }
  }

  return { kind: 'home', base, alternateHrefs }
}

export const redmineHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    if (!hasMarker(content, headers, { html: isRedmineHtml, headers: isRedmineHeaders }, url)) {
      return false
    }

    return getRedminePage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getRedminePage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    const siteFeeds = feeds.forSite(url)

    // An install under a sub-path such as /redmine keeps it in the base of every feed.
    const params: PlatformFeedParams = { base: page.base, project: page.project }

    const getFeedEntry = (
      key: RedmineFeedKey,
      values?: PlatformFeedParams,
    ): DiscoverUriEntry | undefined => {
      return withAlternateSpelling(
        siteFeeds?.getFeedEntry(key, { values: { ...params, ...values } }),
        page.alternateHrefs,
      )
    }

    // The site news, activity, projects and issues need no value from the page, so every page
    // builds them after its own feeds.
    if (page.kind === 'home') {
      return [
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'projects') {
      return [
        getFeedEntry('projects'),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'issues') {
      if (page.project) {
        return [
          getFeedEntry('project-issues'),
          getFeedEntry('news'),
          getFeedEntry('activity'),
          getFeedEntry('projects'),
          getFeedEntry('issues'),
        ]
      }

      return [
        getFeedEntry('issues'),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
      ]
    }

    if (page.kind === 'issue') {
      return [
        getFeedEntry('issue', { issueId: page.issueId }),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'user') {
      return [
        getFeedEntry('user-activity', { userId: page.userId }),
        getFeedEntry('news'),
        getFeedEntry('activity'),
      ]
    }

    if (page.kind === 'news') {
      if (page.project) {
        return [
          getFeedEntry('project-news'),
          getFeedEntry('news'),
          getFeedEntry('activity'),
          getFeedEntry('projects'),
          getFeedEntry('issues'),
        ]
      }

      return [
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'activity') {
      if (page.project) {
        return [
          getFeedEntry('project-activity'),
          getFeedEntry('news'),
          getFeedEntry('activity'),
          getFeedEntry('projects'),
          getFeedEntry('issues'),
        ]
      }

      return [
        getFeedEntry('activity'),
        getFeedEntry('news'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'project' && page.hasIssues && page.hasNews) {
      return [
        getFeedEntry('project-activity'),
        getFeedEntry('project-issues'),
        getFeedEntry('project-news'),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'project' && page.hasIssues) {
      return [
        getFeedEntry('project-activity'),
        getFeedEntry('project-issues'),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'project' && page.hasNews) {
      return [
        getFeedEntry('project-activity'),
        getFeedEntry('project-news'),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'project') {
      return [
        getFeedEntry('project-activity'),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    if (page.kind === 'board') {
      return [
        getFeedEntry('board', { boardId: page.boardId }),
        getFeedEntry('news'),
        getFeedEntry('activity'),
        getFeedEntry('projects'),
        getFeedEntry('issues'),
      ]
    }

    return [
      getFeedEntry('revisions', { repository: page.repository }),
      getFeedEntry('news'),
      getFeedEntry('activity'),
      getFeedEntry('projects'),
      getFeedEntry('issues'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
