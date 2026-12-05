import { livejournal } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic partly covers blog, community, tag, tildePath, userPath, usersHost.

export type LivejournalUrl = { kind: 'journal'; username?: string; tag?: string }

const journalTagRegex = /^\/tag\/([^/]+)/i

const feeds = withHintLabels(livejournal.feeds)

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
  const page = livejournal.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'tag') {
    return { kind: 'journal', username: page.values.journal, tag: page.values.tag }
  }

  return { kind: 'journal', username: page.values.journal }
}

export const livejournalHandler: PlatformHandler = {
  match: (url) => {
    return parseLivejournalUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = livejournal.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A user named in the path is canonicalised to its subdomain, with `_` written as `-`. A name
    // starting or ending with `_` stays on users.livejournal.com, where LiveJournal redirects it.
    const values = page.values.journal ? { ...page.values, scheme: 'https' } : page.values
    const { rawValues } = page

    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('posts-tag', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts-tag', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('userpics', { values, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
