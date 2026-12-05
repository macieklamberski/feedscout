import { insanejournal } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { type PlatformFeedParams, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: posts, userpics.

const feeds = withHintLabels(insanejournal.feeds)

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
    return insanejournal.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = insanejournal.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { tag } = page.values
    const rawValues = page.rawValues

    // An asylum named on www lives on the asylums host.
    if (page.key === 'asylum') {
      // The page reads the asylum as `journal`, and its feed row names it `asylum`.
      const asylumRawValues = { asylum: rawValues?.journal, tag: rawValues?.tag }

      return getFeeds(feeds, { asylum: page.values.journal }, tag, asylumRawValues)
    }

    if (page.key === 'pathJournal') {
      return getFeeds(feeds, { scheme: 'https', journal: page.values.journal }, tag, rawValues)
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // A journal the users host serves by path keeps its feeds there, as does a syndicated feed.
    if (page.key === 'syndicated' || page.key === 'usersJournal') {
      return getFeeds(pageFeeds, { journal: page.values.journal }, tag, rawValues)
    }

    return getFeeds(pageFeeds, {}, tag, rawValues)
  },

  getFeedHint: feeds.getFeedHint,
}
