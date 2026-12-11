import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { githubHandler } from './github.js'

describe('githubHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://github.com/microsoft'],
      [false, 'https://github.com'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(githubHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
    })

    it('should return the discussions feed for an organization discussions page', () => {
      const value = 'https://github.com/orgs/acme/discussions'
      const expected = [
        {
          uri: 'https://github.com/orgs/acme/discussions.atom',
          hint: { key: 'github:discussions', label: 'Discussions' },
        },
      ]

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
    })

    it('should return user activity feed for user profile page', () => {
      const value = 'https://github.com/microsoft'
      const expected = [
        {
          uri: 'https://github.com/microsoft.atom',
          hint: { key: 'github:activity', label: 'Activity' },
        },
      ]

      expect(githubHandler.resolve(value)).toEqual(expected)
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

      expect(githubHandler.resolve(value)).toEqual(expected)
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
