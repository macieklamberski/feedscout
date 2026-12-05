import { getAnyOf } from 'trousse'
import { reddit } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: domain, subreddits.
// Handler needed for: comments, multireddit, post-comments, posts, search, subreddit, user, user-submitted.

export type RedditUrl =
  | { kind: 'home' }
  | { kind: 'siteSort'; sort: string; timeframe?: string }
  | { kind: 'siteSearch'; query: string }
  | { kind: 'subreddits'; sort?: string }
  | { kind: 'subreddit'; subreddit: string; sort?: string; timeframe?: string }
  | { kind: 'search'; subreddit: string; query?: string }
  | { kind: 'wiki'; subreddit: string }
  | { kind: 'post'; subreddit: string; postId: string }
  | { kind: 'user'; username: string }
  | { kind: 'submitted'; username: string }
  | { kind: 'comments'; username: string }
  | { kind: 'userPost'; username: string; postId: string }
  | { kind: 'multireddit'; username: string; multireddit: string }
  | { kind: 'domain'; domain: string }

export const hosts = reddit.hosts.exact

const subredditsSorts = ['new', 'popular']
const sortOptions = ['hot', 'new', 'rising', 'controversial', 'top', 'best']
const timeOptions = ['hour', 'day', 'week', 'month', 'year', 'all']
const timeFilteredSorts = ['top', 'controversial']

const feeds = withHintLabels(reddit.feeds)

const getTimeframe = (sort: string, timeframe: string | undefined): string | undefined => {
  if (!timeFilteredSorts.includes(sort)) {
    return
  }

  return getAnyOf(timeframe, timeOptions)
}

// Combined subreddits work transparently: /r/{sub1}+{sub2} is captured as one name.
export const parseRedditUrl = (url: string): RedditUrl | undefined => {
  const page = reddit.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'home') {
    return { kind: 'home' }
  }

  if (page.key === 'site-sort') {
    const sort = getAnyOf(page.values.sort, sortOptions)

    if (!sort) {
      return
    }

    return { kind: 'siteSort', sort, timeframe: getTimeframe(sort, page.values.timeframe) }
  }

  if (page.key === 'site-search') {
    return { kind: 'siteSearch', query: page.values.query }
  }

  if (page.key === 'subreddits') {
    return { kind: 'subreddits', sort: getAnyOf(page.values.sort, subredditsSorts) }
  }

  if (page.key === 'domain') {
    return { kind: 'domain', domain: page.values.domain }
  }

  if (page.key === 'search') {
    return { kind: 'search', subreddit: page.values.subreddit, query: page.values.query }
  }

  if (page.key === 'wiki') {
    return { kind: 'wiki', subreddit: page.values.subreddit }
  }

  if (page.key === 'post') {
    return { kind: 'post', subreddit: page.values.subreddit, postId: page.values.postId }
  }

  if (page.key === 'subreddit') {
    const sort = getAnyOf(page.values.sort, sortOptions)

    if (sort) {
      return {
        kind: 'subreddit',
        subreddit: page.values.subreddit,
        sort,
        timeframe: getTimeframe(sort, page.values.timeframe),
      }
    }

    return { kind: 'subreddit', subreddit: page.values.subreddit }
  }

  if (page.key === 'multireddit') {
    return {
      kind: 'multireddit',
      username: page.values.username,
      multireddit: page.values.multireddit,
    }
  }

  if (page.key === 'submitted') {
    return { kind: 'submitted', username: page.values.username }
  }

  if (page.key === 'user-post') {
    return { kind: 'userPost', username: page.values.username, postId: page.values.postId }
  }

  if (page.key === 'comments') {
    return { kind: 'comments', username: page.values.username }
  }

  return { kind: 'user', username: page.values.username }
}

export const redditHandler: PlatformHandler = {
  match: (url) => {
    return parseRedditUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseRedditUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = reddit.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'home') {
      return [feeds.getFeedEntry('posts')]
    }

    if (parsed.kind === 'siteSort') {
      const { sort, timeframe } = parsed

      return [feeds.getFeedEntry('posts', { values: { sort, timeframe } })]
    }

    if (parsed.kind === 'siteSearch') {
      return [feeds.getFeedEntry('search', { values: { query: parsed.query } })]
    }

    if (parsed.kind === 'subreddits') {
      return [feeds.getFeedEntry('subreddits', { values: { sort: parsed.sort } })]
    }

    if (parsed.kind === 'search' && parsed.query) {
      return [
        feeds.getFeedEntry('subreddit-search', {
          values: {
            subreddit: parsed.subreddit,
            query: parsed.query,
          },
          rawValues,
        }),
      ]
    }

    if (parsed.kind === 'wiki') {
      return [feeds.getFeedEntry('wiki', { values: { subreddit: parsed.subreddit }, rawValues })]
    }

    if (parsed.kind === 'post') {
      const { subreddit, postId } = parsed

      return [feeds.getFeedEntry('post-comments', { values: { subreddit, postId }, rawValues })]
    }

    if (parsed.kind === 'subreddit') {
      const { subreddit, sort, timeframe } = parsed

      return [
        feeds.getFeedEntry('subreddit', { values: { subreddit, sort, timeframe }, rawValues }),
        feeds.getFeedEntry('comments', { values: { subreddit }, rawValues }),
      ]
    }

    // A subreddit search without a query shows the subreddit.
    if (parsed.kind === 'search') {
      const { subreddit } = parsed

      return [
        feeds.getFeedEntry('subreddit', { values: { subreddit }, rawValues }),
        feeds.getFeedEntry('comments', { values: { subreddit }, rawValues }),
      ]
    }

    if (parsed.kind === 'multireddit') {
      const { username, multireddit } = parsed

      return [feeds.getFeedEntry('multireddit', { values: { username, multireddit }, rawValues })]
    }

    if (parsed.kind === 'submitted') {
      const { username } = parsed

      return [
        feeds.getFeedEntry('user-submitted', { values: { username }, rawValues }),
        feeds.getFeedEntry('user', { values: { username }, rawValues }),
      ]
    }

    if (parsed.kind === 'userPost') {
      const { username, postId } = parsed

      return [feeds.getFeedEntry('post-comments', { values: { username, postId }, rawValues })]
    }

    if (parsed.kind === 'comments') {
      const { username } = parsed

      return [
        feeds.getFeedEntry('user-comments', { values: { username }, rawValues }),
        feeds.getFeedEntry('user', { values: { username }, rawValues }),
      ]
    }

    if (parsed.kind === 'user') {
      return [feeds.getFeedEntry('user', { values: { username: parsed.username }, rawValues })]
    }

    return [feeds.getFeedEntry('domain', { values: { domain: parsed.domain }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
