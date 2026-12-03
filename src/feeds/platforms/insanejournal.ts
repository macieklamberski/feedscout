import { insanejournal } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { type PlatformFeedParams, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: posts, userpics.

export type InsanejournalUrl =
  | { kind: 'journal'; username?: string; tag?: string }
  | { kind: 'asylum'; asylum: string; tag?: string }
  | { kind: 'syndicated'; feed: string; tag?: string }

const feeds = withHintLabels(insanejournal.feeds)

export const parseInsanejournalUrl = (url: string): InsanejournalUrl | undefined => {
  const page = insanejournal.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'asylum') {
    return { kind: 'asylum', asylum: page.values.journal, tag: page.values.tag }
  }

  if (page.key === 'syndicated') {
    return { kind: 'syndicated', feed: page.values.journal, tag: page.values.tag }
  }

  if (page.key === 'journal') {
    return { kind: 'journal', tag: page.values.tag }
  }

  return { kind: 'journal', username: page.values.journal, tag: page.values.tag }
}

// The InsaneJournal engine serves every journal the same feeds, plus a tag's feeds on a tag page.
const getFeeds = (
  table: Pick<typeof feeds, 'getFeedEntry'>,
  params: PlatformFeedParams,
  tag: string | undefined,
  rawValues: PlatformFeedParams | undefined,
): Array<DiscoverUriEntry | undefined> => {
  if (!tag) {
    return [
      table.getFeedEntry('posts', { values: params, rawValues, format: 'rss' }),
      table.getFeedEntry('posts', { values: params, rawValues, format: 'atom' }),
      table.getFeedEntry('userpics', { values: params, rawValues, format: 'atom' }),
    ]
  }

  const tagParams = { ...params, tag }

  return [
    table.getFeedEntry('posts-tag', { values: tagParams, rawValues, format: 'rss' }),
    table.getFeedEntry('posts-tag', { values: tagParams, rawValues, format: 'atom' }),
    table.getFeedEntry('posts', { values: params, rawValues, format: 'rss' }),
    table.getFeedEntry('posts', { values: params, rawValues, format: 'atom' }),
    table.getFeedEntry('userpics', { values: params, rawValues, format: 'atom' }),
  ]
}

export const insanejournalHandler: PlatformHandler = {
  match: (url) => {
    return parseInsanejournalUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseInsanejournalUrl(url)

    if (!parsed) {
      return []
    }

    const page = insanejournal.pages.readUrl(url)
    const rawValues = page?.rawValues

    // An asylum named on www lives on the asylums host.
    if (parsed.kind === 'asylum') {
      // The page reads the asylum as `journal`, and its feed row names it `asylum`.
      const asylumRawValues = { asylum: rawValues?.journal, tag: rawValues?.tag }

      return getFeeds(feeds, { asylum: parsed.asylum }, parsed.tag, asylumRawValues)
    }

    if (parsed.kind === 'syndicated') {
      const pageFeeds = feeds.forSite(url)

      if (!pageFeeds) {
        return []
      }

      return getFeeds(pageFeeds, { journal: parsed.feed }, parsed.tag, rawValues)
    }

    // A journal the users host serves by path keeps its feeds there.
    if (parsed.username && page?.key === 'usersJournal') {
      const pageFeeds = feeds.forSite(url)

      if (!pageFeeds) {
        return []
      }

      return getFeeds(pageFeeds, { journal: parsed.username }, parsed.tag, rawValues)
    }

    if (parsed.username) {
      return getFeeds(feeds, { scheme: 'https', journal: parsed.username }, parsed.tag, rawValues)
    }

    const journalPageFeeds = feeds.forSite(url)

    if (!journalPageFeeds) {
      return []
    }

    return getFeeds(journalPageFeeds, {}, parsed.tag, rawValues)
  },

  getFeedHint: feeds.getFeedHint,
}
