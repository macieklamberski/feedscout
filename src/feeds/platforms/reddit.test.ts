import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { RedditUrl } from './reddit.js'
import { parseRedditUrl, redditHandler } from './reddit.js'

describe('parseRedditUrl', () => {
  it('should return the subreddit for a subreddit page', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/r/programming')).toEqual(expected)
  })

  it('should return the subreddit for every Reddit host', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://www.reddit.com/r/programming')).toEqual(expected)
    expect(parseRedditUrl('https://old.reddit.com/r/programming')).toEqual(expected)
    expect(parseRedditUrl('https://new.reddit.com/r/programming')).toEqual(expected)
  })

  it('should return the subreddit for a trailing slash', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/r/programming/')).toEqual(expected)
  })

  it('should return the subreddit for a URL with query params', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/r/programming?sort=new')).toEqual(expected)
  })

  it('should return the combined subreddits as one name', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming+javascript' }

    expect(parseRedditUrl('https://reddit.com/r/programming+javascript')).toEqual(expected)
  })

  it('should return the subreddit without a feed extension', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://www.reddit.com/r/programming.rss')).toEqual(expected)
    expect(parseRedditUrl('https://www.reddit.com/r/programming.atom')).toEqual(expected)
  })

  it('should return the subreddit with its sort', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming', sort: 'hot' }

    expect(parseRedditUrl('https://reddit.com/r/programming/hot')).toEqual(expected)
  })

  it('should return the lowercase sort for a capitalized subreddit sort', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming', sort: 'hot' }

    expect(parseRedditUrl('https://reddit.com/r/programming/Hot')).toEqual(expected)
  })

  it('should return the subreddit without an unknown section', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/r/programming/about')).toEqual(expected)
  })

  it('should return the search for a subreddit search page', () => {
    const expected: RedditUrl = { kind: 'search', subreddit: 'programming', query: 'rust' }

    expect(parseRedditUrl('https://reddit.com/r/programming/search?q=rust')).toEqual(expected)
  })

  it('should return the wiki for a subreddit wiki page', () => {
    const expected: RedditUrl = { kind: 'wiki', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/r/programming/wiki')).toEqual(expected)
  })

  it('should return the post for a post page', () => {
    const value = 'https://reddit.com/r/AskReddit/comments/abc123/whats_your_favorite'
    const expected: RedditUrl = { kind: 'post', subreddit: 'AskReddit', postId: 'abc123' }

    expect(parseRedditUrl(value)).toEqual(expected)
  })

  it('should return the subreddit for a comments path without a post', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'AskReddit' }

    expect(parseRedditUrl('https://reddit.com/r/AskReddit/comments')).toEqual(expected)
  })

  it('should return the user for a /user/ page', () => {
    const expected: RedditUrl = { kind: 'user', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/user/alice')).toEqual(expected)
  })

  it('should return the user for a /u/ page', () => {
    const expected: RedditUrl = { kind: 'user', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/u/alice')).toEqual(expected)
  })

  it('should return the user without a feed extension', () => {
    const expected: RedditUrl = { kind: 'user', username: 'alice' }

    expect(parseRedditUrl('https://www.reddit.com/u/alice.rss')).toEqual(expected)
    expect(parseRedditUrl('https://www.reddit.com/user/alice.atom')).toEqual(expected)
  })

  it('should return the submitted page of a user', () => {
    const expected: RedditUrl = { kind: 'submitted', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/user/alice/submitted')).toEqual(expected)
  })

  it('should return the submitted page without a feed extension', () => {
    const expected: RedditUrl = { kind: 'submitted', username: 'alice' }

    expect(parseRedditUrl('https://www.reddit.com/user/alice/submitted.rss')).toEqual(expected)
  })

  it('should return the comments page of a user', () => {
    const expected: RedditUrl = { kind: 'comments', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/user/alice/comments')).toEqual(expected)
  })

  it('should return the post of a user for a profile post page', () => {
    const value = 'https://reddit.com/user/alice/comments/abc123/whats_your_favorite'
    const expected: RedditUrl = { kind: 'userPost', username: 'alice', postId: 'abc123' }

    expect(parseRedditUrl(value)).toEqual(expected)
  })

  it('should return the user for an unknown user section', () => {
    const expected: RedditUrl = { kind: 'user', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/user/alice/upvoted')).toEqual(expected)
  })

  it('should return the multireddit for a /user/ multireddit page', () => {
    const value = 'https://reddit.com/user/bob/m/sfwpornnetwork'
    const expected: RedditUrl = {
      kind: 'multireddit',
      username: 'bob',
      multireddit: 'sfwpornnetwork',
    }

    expect(parseRedditUrl(value)).toEqual(expected)
  })

  it('should return the multireddit for a /u/ multireddit page', () => {
    const expected: RedditUrl = {
      kind: 'multireddit',
      username: 'bob',
      multireddit: 'sfwpornnetwork',
    }

    expect(parseRedditUrl('https://reddit.com/u/bob/m/sfwpornnetwork')).toEqual(expected)
  })

  it('should return the multireddit without a feed extension', () => {
    const value = 'https://www.reddit.com/user/bob/m/sfwpornnetwork.rss'
    const expected: RedditUrl = {
      kind: 'multireddit',
      username: 'bob',
      multireddit: 'sfwpornnetwork',
    }

    expect(parseRedditUrl(value)).toEqual(expected)
  })

  it('should return the domain for a domain page', () => {
    const expected: RedditUrl = { kind: 'domain', domain: 'example.com' }

    expect(parseRedditUrl('https://reddit.com/domain/example.com')).toEqual(expected)
  })

  it('should return undefined for an unknown prefix', () => {
    expect(parseRedditUrl('https://reddit.com/settings/profile')).toBeUndefined()
  })

  it('should return the subreddit for a capitalized /R/ prefix', () => {
    const expected: RedditUrl = { kind: 'subreddit', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/R/programming')).toEqual(expected)
  })

  it('should return the multireddit for a capitalized multireddit path', () => {
    const value = 'https://reddit.com/User/bob/M/sfwpornnetwork'
    const expected: RedditUrl = {
      kind: 'multireddit',
      username: 'bob',
      multireddit: 'sfwpornnetwork',
    }

    expect(parseRedditUrl(value)).toEqual(expected)
  })

  it('should return the submitted posts for a capitalized submitted path', () => {
    const expected: RedditUrl = { kind: 'submitted', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/U/alice/Submitted')).toEqual(expected)
  })

  it('should return the domain for a capitalized domain prefix', () => {
    const expected: RedditUrl = { kind: 'domain', domain: 'example.com' }

    expect(parseRedditUrl('https://reddit.com/Domain/example.com')).toEqual(expected)
  })

  it('should return the search for a capitalized subreddit search path', () => {
    const expected: RedditUrl = { kind: 'search', subreddit: 'programming', query: 'rust' }

    expect(parseRedditUrl('https://reddit.com/r/programming/Search?q=rust')).toEqual(expected)
  })

  it('should return the wiki for a capitalized subreddit wiki path', () => {
    const expected: RedditUrl = { kind: 'wiki', subreddit: 'programming' }

    expect(parseRedditUrl('https://reddit.com/r/programming/Wiki')).toEqual(expected)
  })

  it('should return the post for a capitalized comments path', () => {
    const value = 'https://reddit.com/r/AskReddit/Comments/abc123/whats_your_favorite'
    const expected: RedditUrl = { kind: 'post', subreddit: 'AskReddit', postId: 'abc123' }

    expect(parseRedditUrl(value)).toEqual(expected)
  })

  it('should return the comments page of a user for a capitalized comments path', () => {
    const expected: RedditUrl = { kind: 'comments', username: 'alice' }

    expect(parseRedditUrl('https://reddit.com/user/alice/Comments')).toEqual(expected)
  })

  it('should return undefined for a prefix without a name', () => {
    expect(parseRedditUrl('https://reddit.com/r/')).toBeUndefined()
    expect(parseRedditUrl('https://reddit.com/r')).toBeUndefined()
    expect(parseRedditUrl('https://reddit.com/u/')).toBeUndefined()
    expect(parseRedditUrl('https://reddit.com/user')).toBeUndefined()
  })

  it('should return undefined for a name that is only a feed extension', () => {
    expect(parseRedditUrl('https://reddit.com/r/.rss')).toBeUndefined()
  })

  it('should return undefined for other Reddit paths', () => {
    expect(parseRedditUrl('https://reddit.com/about')).toBeUndefined()
    expect(parseRedditUrl('https://reddit.com/wiki')).toBeUndefined()
  })

  it('should return undefined for a sitewide search without a query', () => {
    expect(parseRedditUrl('https://reddit.com/search')).toBeUndefined()
  })

  it('should return the sitewide search with its query', () => {
    const expected: RedditUrl = { kind: 'siteSearch', query: 'typescript' }

    expect(parseRedditUrl('https://reddit.com/search?q=typescript')).toEqual(expected)
  })

  it('should return the home page for the root', () => {
    const expected: RedditUrl = { kind: 'home' }

    expect(parseRedditUrl('https://reddit.com/')).toEqual(expected)
  })

  it('should return the sitewide sort', () => {
    const expected: RedditUrl = { kind: 'siteSort', sort: 'new' }

    expect(parseRedditUrl('https://www.reddit.com/new')).toEqual(expected)
  })

  it('should return the sitewide sort with its timeframe', () => {
    const expected: RedditUrl = { kind: 'siteSort', sort: 'top', timeframe: 'week' }

    expect(parseRedditUrl('https://www.reddit.com/Top?t=week')).toEqual(expected)
  })

  it('should return the subreddit with its sort and timeframe', () => {
    const expected: RedditUrl = {
      kind: 'subreddit',
      subreddit: 'rust',
      sort: 'top',
      timeframe: 'month',
    }

    expect(parseRedditUrl('https://www.reddit.com/r/rust/top?t=month')).toEqual(expected)
  })

  it('should return the subreddit list with its sort', () => {
    const expected: RedditUrl = { kind: 'subreddits', sort: 'popular' }

    expect(parseRedditUrl('https://www.reddit.com/subreddits/popular')).toEqual(expected)
  })

  it('should return the subreddit list without a sort', () => {
    const expected: RedditUrl = { kind: 'subreddits' }

    expect(parseRedditUrl('https://www.reddit.com/subreddits')).toEqual(expected)
  })

  it('should return undefined for another host', () => {
    expect(parseRedditUrl('https://example.com/r/programming')).toBeUndefined()
  })

  it('should return undefined for an invalid URL', () => {
    expect(parseRedditUrl('not-a-url')).toBeUndefined()
  })
})

describe('redditHandler', () => {
  describe('match', () => {
    it('should match a Reddit URL', () => {
      expect(redditHandler.match('https://reddit.com/r/programming', {})).toBe(true)
    })

    it('should not match another host', () => {
      expect(redditHandler.match('https://example.com/r/test', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return RSS feed URL and all-comments feed for subreddit', () => {
      const value = 'https://reddit.com/r/programming'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/.rss',
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
        {
          uri: 'https://www.reddit.com/r/programming/comments/.rss',
          hint: { key: 'reddit:comments', label: 'Comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    const sortedValues: Array<[string, Array<DiscoverUriEntry>]> = [
      [
        'https://reddit.com/r/programming/hot',
        [
          {
            uri: 'https://www.reddit.com/r/programming/hot/.rss',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
      [
        'https://reddit.com/r/programming/new',
        [
          {
            uri: 'https://www.reddit.com/r/programming/new/.rss',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
      [
        'https://reddit.com/r/programming/rising',
        [
          {
            uri: 'https://www.reddit.com/r/programming/rising/.rss',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
      [
        'https://reddit.com/r/programming/controversial',
        [
          {
            uri: 'https://www.reddit.com/r/programming/controversial/.rss',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
      [
        'https://reddit.com/r/programming/top',
        [
          {
            uri: 'https://www.reddit.com/r/programming/top/.rss',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
      [
        'https://reddit.com/r/programming/best',
        [
          {
            uri: 'https://www.reddit.com/r/programming/best/.rss',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
    ]

    it.each(sortedValues)(
      'should return sorted RSS feed URL and all-comments feed for %s',
      (url, expected) => {
        expect(redditHandler.resolve(url, {})).toEqual(expected)
      },
    )

    const timeframeValues: Array<[string, Array<DiscoverUriEntry>]> = [
      [
        'https://reddit.com/r/programming/top?t=week',
        [
          {
            uri: 'https://www.reddit.com/r/programming/top/.rss?t=week',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
      [
        'https://reddit.com/r/programming/controversial?t=all',
        [
          {
            uri: 'https://www.reddit.com/r/programming/controversial/.rss?t=all',
            hint: { key: 'reddit:subreddit', label: 'Subreddit' },
          },
          {
            uri: 'https://www.reddit.com/r/programming/comments/.rss',
            hint: { key: 'reddit:comments', label: 'Comments' },
          },
        ],
      ],
    ]

    it.each(timeframeValues)(
      'should forward ?t=timeframe on time-filtered sort for %s',
      (url, expected) => {
        expect(redditHandler.resolve(url, {})).toEqual(expected)
      },
    )

    it('should keep the + of a combined subreddit as the page writes it', async () => {
      const value = 'https://www.reddit.com/r/programming+javascript'
      const expected: DiscoverUriEntry = {
        uri: 'https://www.reddit.com/r/programming+javascript/.rss',
        hint: { key: 'reddit:subreddit', label: 'Subreddit' },
      }
      const [subredditFeed] = await redditHandler.resolve(value, {})

      expect(subredditFeed).toEqual(expected)
    })

    it('should drop unknown ?t= values', () => {
      const value = 'https://reddit.com/r/programming/top?t=garbage'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/top/.rss',
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
        {
          uri: 'https://www.reddit.com/r/programming/comments/.rss',
          hint: { key: 'reddit:comments', label: 'Comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not forward ?t= on non-time-filtered sorts', () => {
      const value = 'https://reddit.com/r/programming/new?t=week'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/new/.rss',
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
        {
          uri: 'https://www.reddit.com/r/programming/comments/.rss',
          hint: { key: 'reddit:comments', label: 'Comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return base feed and all-comments feed for unknown sort options', () => {
      const value = 'https://reddit.com/r/programming/about'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/.rss',
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
        {
          uri: 'https://www.reddit.com/r/programming/comments/.rss',
          hint: { key: 'reddit:comments', label: 'Comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return sitewide sort feed for /hot', () => {
      const value = 'https://www.reddit.com/hot'
      const expected = [
        {
          uri: 'https://www.reddit.com/hot/.rss',
          hint: { key: 'reddit:posts', label: 'Posts' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return sitewide sort feed with timeframe for /top?t=week', () => {
      const value = 'https://www.reddit.com/top?t=week'
      const expected = [
        {
          uri: 'https://www.reddit.com/top/.rss?t=week',
          hint: { key: 'reddit:posts', label: 'Posts' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return lowercase sitewide sort feed with timeframe for /Top?t=week', () => {
      const value = 'https://www.reddit.com/Top?t=week'
      const expected = [
        {
          uri: 'https://www.reddit.com/top/.rss?t=week',
          hint: { key: 'reddit:posts', label: 'Posts' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should spell a ?t= value in another case as Reddit does', () => {
      const value = 'https://www.reddit.com/top?t=Week'
      const expected = [
        {
          uri: 'https://www.reddit.com/top/.rss?t=week',
          hint: { key: 'reddit:posts', label: 'Posts' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return sitewide sort feed for /best', () => {
      const value = 'https://www.reddit.com/best'
      const expected = [
        {
          uri: 'https://www.reddit.com/best/.rss',
          hint: { key: 'reddit:posts', label: 'Posts' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for /search without q', () => {
      const value = 'https://www.reddit.com/search'

      expect(redditHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return sitewide search feed for /search?q=', () => {
      const value = 'https://www.reddit.com/search?q=typescript'
      const expected = [
        {
          uri: 'https://www.reddit.com/search.rss?q=typescript',
          hint: { key: 'reddit:search', label: 'Search' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return sitewide search feed for /search?q= with a capitalized search segment', () => {
      const value = 'https://www.reddit.com/Search?q=typescript'
      const expected = [
        {
          uri: 'https://www.reddit.com/search.rss?q=typescript',
          hint: { key: 'reddit:search', label: 'Search' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should fall through to base subreddit feed for /r/{sub}/search without q', () => {
      const value = 'https://www.reddit.com/r/programming/search'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/.rss',
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
        {
          uri: 'https://www.reddit.com/r/programming/comments/.rss',
          hint: { key: 'reddit:comments', label: 'Comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return restricted search feed for /r/{sub}/search?q=', () => {
      const value = 'https://www.reddit.com/r/programming/search?q=rust'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/search.rss?q=rust&restrict_sr=on',
          hint: { key: 'reddit:subreddit-search', label: 'Subreddit search' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return wiki feed for /r/{sub}/wiki', () => {
      const value = 'https://www.reddit.com/r/programming/wiki'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/programming/wiki/index.rss',
          hint: { key: 'reddit:wiki', label: 'Wiki' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return subreddit-list feed for /subreddits', () => {
      const value = 'https://www.reddit.com/subreddits'
      const expected = [
        {
          uri: 'https://www.reddit.com/subreddits/.rss',
          hint: { key: 'reddit:subreddits', label: 'Subreddits' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return subreddit-list feed for /subreddits/popular', () => {
      const value = 'https://www.reddit.com/subreddits/popular'
      const expected = [
        {
          uri: 'https://www.reddit.com/subreddits/popular/.rss',
          hint: { key: 'reddit:subreddits', label: 'Subreddits' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return subreddit-list feed for /subreddits/new', () => {
      const value = 'https://www.reddit.com/subreddits/new'
      const expected = [
        {
          uri: 'https://www.reddit.com/subreddits/new/.rss',
          hint: { key: 'reddit:subreddits', label: 'Subreddits' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return lowercase subreddit-list feed for /Subreddits/New', () => {
      const value = 'https://www.reddit.com/Subreddits/New'
      const expected = [
        {
          uri: 'https://www.reddit.com/subreddits/new/.rss',
          hint: { key: 'reddit:subreddits', label: 'Subreddits' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the sort of a subreddit-list feed URL', () => {
      const value = 'https://www.reddit.com/subreddits/new.rss'
      const expected = [
        {
          uri: 'https://www.reddit.com/subreddits/new/.rss',
          hint: { key: 'reddit:subreddits', label: 'Subreddits' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return subreddit-list feed for /reddits alias', () => {
      const value = 'https://www.reddit.com/reddits'
      const expected = [
        {
          uri: 'https://www.reddit.com/subreddits/.rss',
          hint: { key: 'reddit:subreddits', label: 'Subreddits' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not return subreddit-list feed for a path extending /subreddits', () => {
      const value = 'https://www.reddit.com/subredditsfoo'

      expect(redditHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return RSS feed URL for post comments', () => {
      const value = 'https://reddit.com/r/AskReddit/comments/abc123/whats_your_favorite'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/AskReddit/comments/abc123/.rss',
          hint: { key: 'reddit:post-comments', label: 'Post comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for domain tracking', () => {
      const value = 'https://reddit.com/domain/example.com'
      const expected = [
        {
          uri: 'https://www.reddit.com/domain/example.com/.rss',
          hint: { key: 'reddit:domain', label: 'Domain' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for user profile', () => {
      const value = 'https://reddit.com/user/alice'
      const expected = [
        {
          uri: 'https://www.reddit.com/user/alice/.rss',
          hint: { key: 'reddit:user', label: 'User' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return submitted and profile feeds for /user/{user}/submitted', () => {
      const value = 'https://reddit.com/user/alice/submitted'
      const expected = [
        {
          uri: 'https://www.reddit.com/user/alice/submitted/.rss',
          hint: { key: 'reddit:user-submitted', label: 'Submitted' },
        },
        {
          uri: 'https://www.reddit.com/user/alice/.rss',
          hint: { key: 'reddit:user', label: 'User' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return user-comments and profile feeds for /user/{user}/comments', () => {
      const value = 'https://reddit.com/user/alice/comments'
      const expected = [
        {
          uri: 'https://www.reddit.com/user/alice/comments/.rss',
          hint: { key: 'reddit:user-comments', label: 'Comments' },
        },
        {
          uri: 'https://www.reddit.com/user/alice/.rss',
          hint: { key: 'reddit:user', label: 'User' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the post comments feed for a profile post', () => {
      const value = 'https://reddit.com/user/alice/comments/abc123/whats_your_favorite'
      const expected = [
        {
          uri: 'https://www.reddit.com/user/alice/comments/abc123/.rss',
          hint: { key: 'reddit:post-comments', label: 'Post comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return RSS feed URL for multireddit', () => {
      const value = 'https://reddit.com/user/bob/m/sfwpornnetwork'
      const expected = [
        {
          uri: 'https://www.reddit.com/user/bob/m/sfwpornnetwork/.rss',
          hint: { key: 'reddit:multireddit', label: 'Multireddit' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for invalid paths', () => {
      const value = 'https://reddit.com/about'

      expect(redditHandler.resolve(value, {})).toHaveLength(0)
    })

    it('should return RSS feed URL for homepage', () => {
      const value = 'https://reddit.com/'
      const expected = [
        {
          uri: 'https://www.reddit.com/.rss',
          hint: { key: 'reddit:posts', label: 'Posts' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })

    it('should treat malformed comments URL without post ID as subreddit', () => {
      // /r/AskReddit/comments/ carries no post ID, so the parser reads it as the subreddit.
      const value = 'https://reddit.com/r/AskReddit/comments/'
      const expected = [
        {
          uri: 'https://www.reddit.com/r/AskReddit/.rss',
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
        {
          uri: 'https://www.reddit.com/r/AskReddit/comments/.rss',
          hint: { key: 'reddit:comments', label: 'Comments' },
        },
      ]

      expect(redditHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the comments hint for a subreddit comments feed on the old host', () => {
      const value = 'https://old.reddit.com/r/longevity/comments/.rss'
      const expected: DiscoverUriHint = { key: 'reddit:comments', label: 'Comments' }

      expect(redditHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a feed URL as itself', async () => {
      const value = 'https://old.reddit.com/r/emacs.rss'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: { key: 'reddit:subreddit', label: 'Subreddit' },
        },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [redditHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
