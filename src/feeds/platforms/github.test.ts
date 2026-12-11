import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { githubHandler } from './github.js'

describe('githubHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://github.com/microsoft'],
      [true, 'https://github.com/my-org'],
      [true, 'https://www.github.com/octocat'],
      [true, 'https://github.com/octocat/Hello-World'],
      [true, 'https://github.com/octocat/Hello-World/tree/main/src'],
      [true, 'https://github.com/orgs/acme/discussions/categories/announcements'],
      [true, 'https://github.com/acme/app/discussions/categories/q-a'],
      [true, 'https://github.com/acme/app/commits/dev'],
      [false, 'https://github.com/robots.txt'],
      [false, 'https://github.com/octo.cat/hello-world'],
      [false, 'https://github.com'],
      [false, 'https://example.com/owner/repo'],
      [false, 'not-a-url'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(githubHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    const firstFeedValues: Array<[string, string]> = [
      ['https://github.com/Octocat', 'https://github.com/Octocat.atom'],
      ['https://github.com/octocat.png', 'https://github.com/octocat.atom'],
      ['https://github.com/orgs/someorg', 'https://github.com/someorg.atom'],
      ['https://github.com/orgs/Acme/discussions', 'https://github.com/orgs/Acme/discussions.atom'],
      ['https://github.com/Orgs/acme/discussions', 'https://github.com/orgs/acme/discussions.atom'],
      ['https://github.com/owner/my%20repo', 'https://github.com/owner/my%20repo/releases.atom'],
    ]

    it.each(firstFeedValues)('should return the page feed of %s first', async (url, expected) => {
      const [pageFeed] = await githubHandler.resolve(url, {})

      expect(pageFeed).toMatchObject({ uri: expected })
    })

    it('should keep the plus of a branch as the page writes it', () => {
      const value = 'https://github.com/alice/repo/tree/c+plus'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://github.com/alice/repo/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/alice/repo/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/alice/repo/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/alice/repo/commits/c+plus.atom',
          hint: { key: 'github:branch-commits', label: 'Branch commits' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the wiki feed for a capitalized wiki segment', () => {
      const value = 'https://github.com/microsoft/vscode/Wiki'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/wiki.atom',
          hint: { key: 'github:wiki', label: 'Wiki' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not return the wiki feed for a repository named wiki', () => {
      const value = 'https://github.com/owner/Wiki'
      const expected = [
        {
          uri: 'https://github.com/owner/Wiki/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/owner/Wiki/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/owner/Wiki/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not return the discussions feed for a repository named discussions', () => {
      const value = 'https://github.com/owner/Discussions'
      const expected = [
        {
          uri: 'https://github.com/owner/Discussions/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/owner/Discussions/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/owner/Discussions/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return releases, commits, and tags feeds for repository', () => {
      const value = 'https://github.com/microsoft/vscode'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include wiki feed when on wiki page', () => {
      const value = 'https://github.com/microsoft/vscode/wiki'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/wiki.atom',
          hint: { key: 'github:wiki', label: 'Wiki' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include branch-specific commits feed when on branch page', () => {
      const value = 'https://github.com/microsoft/vscode/tree/main'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits/main.atom',
          hint: { key: 'github:branch-commits', label: 'Branch commits' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include branch-specific commits feed when on branch page with a capitalized tree segment', () => {
      const value = 'https://github.com/microsoft/vscode/Tree/main'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits/main.atom',
          hint: { key: 'github:branch-commits', label: 'Branch commits' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not include branch commits feed for tree path with subdirectory', () => {
      const value = 'https://github.com/microsoft/vscode/tree/main/src'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include discussions feed when on discussions page', () => {
      const value = 'https://github.com/microsoft/vscode/discussions'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include discussions feed when on discussions page with a capitalized discussions segment', () => {
      const value = 'https://github.com/microsoft/vscode/Discussions'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include category-scoped discussion feed when on category page', () => {
      const value = 'https://github.com/microsoft/vscode/discussions/categories/announcements'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/discussions/categories/announcements.atom',
          hint: { key: 'github:discussion-category', label: 'Discussion category' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include category-scoped discussion feed when on category page with a capitalized categories segment', () => {
      const value = 'https://github.com/microsoft/vscode/discussions/Categories/announcements'
      const expected = [
        {
          uri: 'https://github.com/microsoft/vscode/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
        {
          uri: 'https://github.com/microsoft/vscode/discussions/categories/announcements.atom',
          hint: { key: 'github:discussion-category', label: 'Discussion category' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the discussions feed for an organization discussions page', () => {
      const value = 'https://github.com/orgs/acme/discussions'
      const expected = [
        {
          uri: 'https://github.com/orgs/acme/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include category-scoped discussion feed when on organization category page', () => {
      const value = 'https://github.com/orgs/acme/discussions/categories/announcements'
      const expected = [
        {
          uri: 'https://github.com/orgs/acme/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
        {
          uri: 'https://github.com/orgs/acme/discussions/categories/announcements.atom',
          hint: { key: 'github:discussion-category', label: 'Discussion category' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include category-scoped discussion feed when on organization category page with a capitalized categories segment', () => {
      const value = 'https://github.com/orgs/acme/discussions/Categories/announcements'
      const expected = [
        {
          uri: 'https://github.com/orgs/acme/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
        {
          uri: 'https://github.com/orgs/acme/discussions/categories/announcements.atom',
          hint: { key: 'github:discussion-category', label: 'Discussion category' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return user activity feed for user profile page', () => {
      const value = 'https://github.com/microsoft'
      const expected = [
        {
          uri: 'https://github.com/microsoft.atom',
          hint: { key: 'github:activity', label: 'Activity' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the owner activity feed for an organization page', () => {
      const value = 'https://github.com/orgs/someorg'
      const expected = [
        {
          uri: 'https://github.com/someorg.atom',
          hint: { key: 'github:activity', label: 'Activity' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    const routeSuffixValues: Array<string> = [
      'https://github.com/alice.atom',
      'https://github.com/alice.png',
    ]

    it.each(routeSuffixValues)('should return the user activity feed for %s', (value) => {
      const expected = [
        {
          uri: 'https://github.com/alice.atom',
          hint: { key: 'github:activity', label: 'Activity' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not include wiki feed for repos with wiki in name', () => {
      const value = 'https://github.com/owner/wiki-tools'
      const expected = [
        {
          uri: 'https://github.com/owner/wiki-tools/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/owner/wiki-tools/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/owner/wiki-tools/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should not include discussions feed for repos with discussions in name', () => {
      const value = 'https://github.com/owner/discussions-api'
      const expected = [
        {
          uri: 'https://github.com/owner/discussions-api/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/owner/discussions-api/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/owner/discussions-api/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include file-specific commits feed when viewing a file', () => {
      const value = 'https://github.com/anthropics/sdk/blob/main/src/index.ts'
      const expected = [
        {
          uri: 'https://github.com/anthropics/sdk/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/commits/main/src/index.ts.atom',
          hint: { key: 'github:file-history', label: 'File history' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include file-specific commits feed when viewing a file with a capitalized blob segment', () => {
      const value = 'https://github.com/anthropics/sdk/Blob/main/src/index.ts'
      const expected = [
        {
          uri: 'https://github.com/anthropics/sdk/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/commits/main/src/index.ts.atom',
          hint: { key: 'github:file-history', label: 'File history' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should include file-specific commits feed when on file history page', () => {
      const value = 'https://github.com/anthropics/sdk/commits/main/src/index.ts'
      const expected = [
        {
          uri: 'https://github.com/anthropics/sdk/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/anthropics/sdk/commits/main/src/index.ts.atom',
          hint: { key: 'github:file-history', label: 'File history' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })

    it('should build the directory history feed without the trailing slash of the page', () => {
      const value = 'https://github.com/alice/example/commits/main/src/'
      const expected = [
        {
          uri: 'https://github.com/alice/example/releases.atom',
          hint: { key: 'github:releases', label: 'Releases' },
        },
        {
          uri: 'https://github.com/alice/example/commits.atom',
          hint: { key: 'github:commits', label: 'Commits' },
        },
        {
          uri: 'https://github.com/alice/example/tags.atom',
          hint: { key: 'github:tags', label: 'Tags' },
        },
        {
          uri: 'https://github.com/alice/example/commits/main/src.atom',
          hint: { key: 'github:file-history', label: 'File history' },
        },
      ]

      expect(githubHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the wiki hint for a feed on the www host', () => {
      const value = 'https://www.github.com/AliceCorp/alicetool/wiki.atom'
      const expected: DiscoverUriHint = { key: 'github:wiki', label: 'Wiki' }

      expect(githubHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the private activity hint for a private feed without a token', () => {
      const value = 'https://github.com/alice.private.atom'
      const expected: DiscoverUriHint = {
        key: 'github:private-activity',
        label: 'Private activity',
      }

      expect(githubHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a user feed as itself', async () => {
      const value = 'https://github.com/a99f.atom'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'github:activity', label: 'Activity' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [githubHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})
