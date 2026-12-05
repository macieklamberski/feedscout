import { decodeSegment, getOrigin, isHostOf, isSubdomainOf, parseUrl } from 'trousse'
import { livejournal } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { type PlatformFeedTable, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getHostOrigin, getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic partly covers blog, community, tag, tildePath, userPath, usersHost.

export type LivejournalUrl = { kind: 'journal'; username?: string; tag?: string }

type JournalFeedKey = 'posts' | 'posts-tag' | 'userpics'

const domains = livejournal.hosts.tenant
const wwwHosts = ['www.livejournal.com']
const legacyUserHosts = livejournal.hosts.exact
// The mobile site and the syndication host name a journal in the path, in a form no feed URL
// is built from.
const pathHosts = ['m.livejournal.com', 'syndicated.livejournal.com']

const wwwUsersPathRegex = /^\/(?:users\/|~)([^/]+)/i
const legacyUserPathRegex = /^\/([^/]+)/
const journalTagRegex = /^\/tag\/([^/]+)/i

const feeds = withHintLabels(livejournal.feeds)

// The feeds of a journal from its root, plus a tag's feeds on a tag page.
const getJournalEntries = (
  table: Pick<PlatformFeedTable<JournalFeedKey>, 'getFeedEntry'>,
  root: string,
  tag: string | undefined,
): Array<DiscoverUriEntry | undefined> => {
  if (tag) {
    const params = { root, tag: decodeSegment(tag) ?? tag }

    return [
      table.getFeedEntry('posts-tag', { values: params, format: 'rss' }),
      table.getFeedEntry('posts-tag', { values: params, format: 'atom' }),
      table.getFeedEntry('posts', { values: params, format: 'rss' }),
      table.getFeedEntry('posts', { values: params, format: 'atom' }),
      table.getFeedEntry('userpics', { values: params, format: 'atom' }),
    ]
  }

  return [
    table.getFeedEntry('posts', { values: { root }, format: 'rss' }),
    table.getFeedEntry('posts', { values: { root }, format: 'atom' }),
    table.getFeedEntry('userpics', { values: { root }, format: 'atom' }),
  ]
}

// Journal names on the LiveJournal engine carry no dots, so a dotted segment such as robots.txt is
// a file of the site.
export const getJournalName = (pathname: string, regex: RegExp): string | undefined => {
  const name = pathname.match(regex)?.[1]

  if (!name || name.includes('.')) {
    return
  }

  return name
}

// A tag page names its tag after the journal: `/tag/film` on a journal's own host, and
// `/users/alice/tag/film` where the path names the journal.
export const getJournalTag = (pathname: string, journalRegex?: RegExp): string | undefined => {
  const journalPath = journalRegex?.exec(pathname)?.[0] ?? ''

  return pathname.slice(journalPath.length).match(journalTagRegex)?.[1]
}

export const parseLivejournalUrl = (url: string): LivejournalUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (!isSubdomainOf(parsedUrl, domains)) {
    return
  }

  const { pathname } = parsedUrl

  // The www, users and community hosts name a journal only by a user in the path.
  if (isHostOf(url, wwwHosts)) {
    const username = getJournalName(pathname, wwwUsersPathRegex)

    if (!username) {
      return
    }

    return { kind: 'journal', username, tag: getJournalTag(pathname, wwwUsersPathRegex) }
  }

  // Legacy users./community. hosts: the first path segment is the user.
  if (isHostOf(url, legacyUserHosts)) {
    const username = getJournalName(pathname, legacyUserPathRegex)

    if (!username) {
      return
    }

    return { kind: 'journal', username, tag: getJournalTag(pathname, legacyUserPathRegex) }
  }

  // An image host such as `ic.pics.livejournal.com` is nested, so no journal.
  if (!getTenantSubdomain(url, domains) || isHostOf(url, pathHosts)) {
    return
  }

  return { kind: 'journal', tag: getJournalTag(pathname) }
}

// A journal on its own subdomain, which the parser checked, keeps the page's origin. A user named
// in the path is canonicalised to its subdomain, with `_` written as `-`. LiveJournal redirects a
// name starting or ending with `_` to its path on users.livejournal.com, so its feeds stay there.
const getJournalRoot = (url: string, username: string | undefined): string | undefined => {
  if (!username) {
    return getOrigin(url)
  }

  const label = username.replaceAll('_', '-')

  if (label.startsWith('-') || label.endsWith('-')) {
    return `https://users.livejournal.com/${label}`
  }

  return getHostOrigin(`${label}.livejournal.com`)
}

export const livejournalHandler: PlatformHandler = {
  match: (url) => {
    return parseLivejournalUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseLivejournalUrl(url)

    if (!parsed) {
      return []
    }

    const page = feeds.forSite(url)
    const root = getJournalRoot(url, parsed.username)

    if (!page || !root) {
      return []
    }

    return getJournalEntries(page, root, parsed.tag)
  },

  getFeedHint: feeds.getFeedHint,
}
