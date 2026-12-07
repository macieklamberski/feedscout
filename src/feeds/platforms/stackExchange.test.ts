import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import {
  parseStackExchangeUrl,
  type StackExchangeUrl,
  stackExchangeHandler,
} from './stackExchange.js'

describe('parseStackExchangeUrl', () => {
  it('should return the tag with its sort for a tag page', () => {
    const value = 'https://stackoverflow.com/questions/tagged/javascript?tab=Newest'
    const expected: StackExchangeUrl = { kind: 'tag', tag: 'javascript', sort: 'newest' }

    expect(parseStackExchangeUrl(value)).toEqual(expected)
  })

  it('should return a percent-encoded tag decoded', () => {
    const expected: StackExchangeUrl = { kind: 'tag', tag: 'c#', sort: undefined }

    expect(parseStackExchangeUrl('https://stackoverflow.com/questions/tagged/c%23')).toEqual(
      expected,
    )
  })

  it('should return the question for a question page', () => {
    const expected: StackExchangeUrl = { kind: 'question', questionId: '12345' }

    expect(parseStackExchangeUrl('https://stackoverflow.com/questions/12345/title')).toEqual(
      expected,
    )
  })

  it('should return the user for a user page', () => {
    const expected: StackExchangeUrl = { kind: 'user', userId: '42' }

    expect(parseStackExchangeUrl('https://superuser.com/users/42/name')).toEqual(expected)
  })

  it('should return a one-digit question id whole', () => {
    const expected: StackExchangeUrl = { kind: 'question', questionId: '1' }

    expect(parseStackExchangeUrl('https://stackoverflow.com/questions/1')).toEqual(expected)
  })

  it('should return undefined for a question id with a letter', () => {
    expect(parseStackExchangeUrl('https://stackoverflow.com/questions/12345abc')).toBeUndefined()
  })

  it('should return a one-digit user id whole', () => {
    const expected: StackExchangeUrl = { kind: 'user', userId: '1' }

    expect(parseStackExchangeUrl('https://superuser.com/users/1')).toEqual(expected)
  })

  it('should return undefined for a user id with a letter', () => {
    expect(parseStackExchangeUrl('https://superuser.com/users/42abc')).toBeUndefined()
  })

  it('should return the collective for a collective page', () => {
    const expected: StackExchangeUrl = { kind: 'collective', collective: 'google-cloud' }

    expect(parseStackExchangeUrl('https://stackoverflow.com/collectives/google-cloud')).toEqual(
      expected,
    )
  })

  it('should return the home page for the root', () => {
    const expected: StackExchangeUrl = { kind: 'home' }

    expect(parseStackExchangeUrl('https://unix.stackexchange.com/')).toEqual(expected)
  })

  it('should return undefined for another page', () => {
    expect(parseStackExchangeUrl('https://stackoverflow.com/help')).toBeUndefined()
  })

  it('should return the home page for the network host', () => {
    const expected: StackExchangeUrl = { kind: 'home' }

    expect(parseStackExchangeUrl('https://stackexchange.com/')).toEqual(expected)
  })

  it('should return undefined for a user on the network host', () => {
    expect(parseStackExchangeUrl('https://stackexchange.com/users/12345/example')).toBeUndefined()
  })

  it('should return undefined for another host', () => {
    expect(parseStackExchangeUrl('https://example.com/questions/12345')).toBeUndefined()
  })
})

describe('stackExchangeHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://stackoverflow.com/questions/tagged/javascript'],
      [true, 'https://www.stackoverflow.com/questions/12345'],
      [true, 'https://serverfault.com/users/123'],
      [true, 'https://superuser.com/'],
      [true, 'https://askubuntu.com/questions/tagged/apt'],
      [true, 'https://stackapps.com/'],
      [true, 'https://mathoverflow.net/questions/tagged/algebra'],
      [true, 'https://meta.stackoverflow.com/'],
      [true, 'https://es.stackoverflow.com/'],
      [true, 'https://meta.mathoverflow.net/'],
      [true, 'https://math.stackexchange.com/questions/tagged/calculus'],
      [true, 'https://gaming.stackexchange.com/'],
      [false, 'https://example.com/questions'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(stackExchangeHandler.match(url)).toBe(expected)
    })

    it('should return false for invalid URL', () => {
      expect(stackExchangeHandler.match('not-a-url')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Stack Exchange', () => {
      expect(stackExchangeHandler.resolve('https://example.com/')).toHaveLength(0)
    })

    it('should return tag feed for tag page on Stack Overflow', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return tag feed for tag page on Stack Overflow with a capitalized questions segment', () => {
      const value = 'https://stackoverflow.com/Questions/tagged/javascript'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the %2B of a tag as the page writes it', () => {
      const value = 'https://stackoverflow.com/questions/tagged/c%2B%2B'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/c%2B%2B',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return tag feed for combined tags on Stack Overflow', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript+typescript'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript+typescript',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return question feed for question page on Stack Overflow', () => {
      const value = 'https://stackoverflow.com/questions/12345/how-to-do-something'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/question/12345',
          hint: { key: 'stackexchange:question', label: 'Question' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return question feed for question page on Stack Overflow with a capitalized questions segment', () => {
      const value = 'https://stackoverflow.com/Questions/12345/how-to-do-something'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/question/12345',
          hint: { key: 'stackexchange:question', label: 'Question' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return user feed for user page on Stack Overflow', () => {
      const value = 'https://stackoverflow.com/users/123/username'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/user/123',
          hint: { key: 'stackexchange:user', label: 'User' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return user feed for user page on Stack Overflow with a capitalized users segment', () => {
      const value = 'https://stackoverflow.com/Users/123/username'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/user/123',
          hint: { key: 'stackexchange:user', label: 'User' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return tag feed with correct origin for Stack Exchange subdomain', () => {
      const value = 'https://math.stackexchange.com/questions/tagged/calculus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://math.stackexchange.com/feeds/tag/calculus',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://math.stackexchange.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return question feed for question page on Server Fault', () => {
      const value = 'https://serverfault.com/questions/98765/some-question'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://serverfault.com/feeds/question/98765',
          hint: { key: 'stackexchange:question', label: 'Question' },
        },
        {
          uri: 'https://serverfault.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return user feed for user page on Ask Ubuntu', () => {
      const value = 'https://askubuntu.com/users/456/username'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://askubuntu.com/feeds/user/456',
          hint: { key: 'stackexchange:user', label: 'User' },
        },
        {
          uri: 'https://askubuntu.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return question feed for question page on MathOverflow', () => {
      const value = 'https://mathoverflow.net/questions/54321/some-question'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://mathoverflow.net/feeds/question/54321',
          hint: { key: 'stackexchange:question', label: 'Question' },
        },
        {
          uri: 'https://mathoverflow.net/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return site-wide newest feed for homepage', () => {
      const value = 'https://stackoverflow.com/'
      const expected = [
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return site-wide newest feed for subdomain homepage', () => {
      const value = 'https://math.stackexchange.com/'
      const expected = [
        {
          uri: 'https://math.stackexchange.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return collective feed for collectives page', () => {
      const value = 'https://stackoverflow.com/collectives/aws'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/collectives/aws',
          hint: { key: 'stackexchange:collective', label: 'Collective' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should keep the + of a collective as the page writes it', async () => {
      const value = 'https://stackoverflow.com/collectives/c+plus'
      const expected: DiscoverUriEntry = {
        uri: 'https://stackoverflow.com/feeds/collectives/c+plus',
        hint: { key: 'stackexchange:collective', label: 'Collective' },
      }
      const [collectiveFeed] = await stackExchangeHandler.resolve(value)

      expect(collectiveFeed).toEqual(expected)
    })

    it('should return collective feed for collectives page with a capitalized collectives segment', () => {
      const value = 'https://stackoverflow.com/Collectives/aws'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/collectives/aws',
          hint: { key: 'stackexchange:collective', label: 'Collective' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    const allowedSortValues: Array<[string, Array<DiscoverUriEntry>]> = [
      [
        'https://stackoverflow.com/questions/tagged/javascript?sort=newest',
        [
          {
            uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=newest',
            hint: { key: 'stackexchange:tag', label: 'Tag' },
          },
          {
            uri: 'https://stackoverflow.com/feeds',
            hint: { key: 'stackexchange:newest', label: 'Newest questions' },
          },
        ],
      ],
      [
        'https://stackoverflow.com/questions/tagged/javascript?sort=active',
        [
          {
            uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=active',
            hint: { key: 'stackexchange:tag', label: 'Tag' },
          },
          {
            uri: 'https://stackoverflow.com/feeds',
            hint: { key: 'stackexchange:newest', label: 'Newest questions' },
          },
        ],
      ],
      [
        'https://stackoverflow.com/questions/tagged/javascript?sort=votes',
        [
          {
            uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=votes',
            hint: { key: 'stackexchange:tag', label: 'Tag' },
          },
          {
            uri: 'https://stackoverflow.com/feeds',
            hint: { key: 'stackexchange:newest', label: 'Newest questions' },
          },
        ],
      ],
      [
        'https://stackoverflow.com/questions/tagged/javascript?sort=creation',
        [
          {
            uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=creation',
            hint: { key: 'stackexchange:tag', label: 'Tag' },
          },
          {
            uri: 'https://stackoverflow.com/feeds',
            hint: { key: 'stackexchange:newest', label: 'Newest questions' },
          },
        ],
      ],
      [
        'https://stackoverflow.com/questions/tagged/javascript?sort=month',
        [
          {
            uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=month',
            hint: { key: 'stackexchange:tag', label: 'Tag' },
          },
          {
            uri: 'https://stackoverflow.com/feeds',
            hint: { key: 'stackexchange:newest', label: 'Newest questions' },
          },
        ],
      ],
    ]

    it.each(allowedSortValues)(
      'should pass through allowed ?sort= value for %s',
      (url, expected) => {
        expect(stackExchangeHandler.resolve(url)).toEqual(expected)
      },
    )

    it('should pass through ?tab= on tag feed (lowercased) when value is allowed', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript?tab=Active'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=active',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should spell a ?sort= value in another case as Stack Exchange does', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript?sort=Newest'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=newest',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should pass through hot sort', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript?sort=hot'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=hot',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should pass through week sort', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript?sort=week'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript?sort=week',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should drop disallowed ?tab= values silently', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript?tab=Frequent'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should drop unknown sort values silently', () => {
      const value = 'https://stackoverflow.com/questions/tagged/javascript?sort=garbage'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://stackoverflow.com/feeds/tag/javascript',
          hint: { key: 'stackexchange:tag', label: 'Tag' },
        },
        {
          uri: 'https://stackoverflow.com/feeds',
          hint: { key: 'stackexchange:newest', label: 'Newest questions' },
        },
      ]

      expect(stackExchangeHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for unrecognized path', () => {
      expect(stackExchangeHandler.resolve('https://stackoverflow.com/company')).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the tag hint for a tag feed by the tagnames query', () => {
      const value = 'https://stackoverflow.com/feeds/tag?sort=newest&tagnames=javascript'
      const expected: DiscoverUriHint = { key: 'stackexchange:tag', label: 'Tag' }

      expect(stackExchangeHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})

describe('discoverUrisFromPlatform', () => {
  it('should return a tag feed by the tagnames query as itself', async () => {
    const value = 'https://stackoverflow.com/feeds/tag?tagnames=c%2B%2B'
    const options = {
      ...defaultPlatformOptions,
      handlers: [stackExchangeHandler],
      baseUrl: value,
    }
    const expected: Array<DiscoverUriEntry> = [
      {
        uri: 'https://stackoverflow.com/feeds/tag?tagnames=c%2B%2B',
        hint: { key: 'stackexchange:tag', label: 'Tag' },
      },
    ]

    expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
  })
})
