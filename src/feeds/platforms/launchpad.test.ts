import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { launchpadHandler } from './launchpad.js'

describe('launchpadHandler', () => {
  describe('match', () => {
    it('should match a project page', () => {
      expect(launchpadHandler.match('https://launchpad.net/example', {})).toBe(true)
    })

    it('should not match a project on the answers host', () => {
      expect(launchpadHandler.match('https://answers.launchpad.net/example', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a URL outside Launchpad', () => {
      expect(launchpadHandler.resolve('https://example.com/', {})).toHaveLength(0)
    })

    it('should return the site announcements for the home page', () => {
      const expected = [
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve('https://launchpad.net/', {})).toEqual(expected)
    })

    it('should return the site latest bugs for the bugs home page', () => {
      const expected = [
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
      ]

      expect(launchpadHandler.resolve('https://bugs.launchpad.net/', {})).toEqual(expected)
    })

    it('should return every project feed for a project page', () => {
      const value = 'https://launchpad.net/example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://feeds.launchpad.net/example/announcements.atom',
          hint: { key: 'launchpad:project-announcements', label: 'Project announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/example/latest-bugs.atom',
          hint: { key: 'launchpad:project-bugs', label: 'Project latest bugs' },
        },
        {
          uri: 'http://feeds.launchpad.net/example/branches.atom',
          hint: { key: 'launchpad:project-branches', label: 'Project branches' },
        },
        {
          uri: 'http://feeds.launchpad.net/example/revisions.atom',
          hint: { key: 'launchpad:project-revisions', label: 'Project revisions' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the plus of a project as the page writes it', async () => {
      const value = 'https://launchpad.net/libstdc++'
      const expected: DiscoverUriEntry = {
        uri: 'http://feeds.launchpad.net/libstdc++/announcements.atom',
        hint: { key: 'launchpad:project-announcements', label: 'Project announcements' },
      }
      const [announcementsFeed] = await launchpadHandler.resolve(value, {})

      expect(announcementsFeed).toEqual(expected)
    })

    it('should return the latest bugs for a project on the bugs host', () => {
      const value = 'https://bugs.launchpad.net/example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://feeds.launchpad.net/example/latest-bugs.atom',
          hint: { key: 'launchpad:project-bugs', label: 'Project latest bugs' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the code feeds for a project on the code host', () => {
      const value = 'https://code.launchpad.net/example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://feeds.launchpad.net/example/branches.atom',
          hint: { key: 'launchpad:project-branches', label: 'Project branches' },
        },
        {
          uri: 'http://feeds.launchpad.net/example/revisions.atom',
          hint: { key: 'launchpad:project-revisions', label: 'Project revisions' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the person feeds for a person page', () => {
      const value = 'https://launchpad.net/~example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://feeds.launchpad.net/~example/latest-bugs.atom',
          hint: { key: 'launchpad:person-bugs', label: 'Person latest bugs' },
        },
        {
          uri: 'http://feeds.launchpad.net/~example/branches.atom',
          hint: { key: 'launchpad:person-branches', label: 'Person branches' },
        },
        {
          uri: 'http://feeds.launchpad.net/~example/revisions.atom',
          hint: { key: 'launchpad:person-revisions', label: 'Person revisions' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the person bugs for a person on the bugs host', () => {
      const value = 'https://bugs.launchpad.net/~example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://feeds.launchpad.net/~example/latest-bugs.atom',
          hint: { key: 'launchpad:person-bugs', label: 'Person latest bugs' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the person code feeds for a person on the code host', () => {
      const value = 'https://code.launchpad.net/~example'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'http://feeds.launchpad.net/~example/branches.atom',
          hint: { key: 'launchpad:person-branches', label: 'Person branches' },
        },
        {
          uri: 'http://feeds.launchpad.net/~example/revisions.atom',
          hint: { key: 'launchpad:person-revisions', label: 'Person revisions' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the bug feed for a bug page', () => {
      const expected = [
        {
          uri: 'http://feeds.launchpad.net/bugs/123/bug.atom',
          hint: { key: 'launchpad:bug', label: 'Bug' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve('https://bugs.launchpad.net/example/+bug/123', {})).toEqual(
        expected,
      )
    })

    it('should return the package latest bugs for a source package page', () => {
      const value = 'https://bugs.launchpad.net/example/+source/package'
      const expected = [
        {
          uri: 'http://feeds.launchpad.net/example/+source/package/latest-bugs.atom',
          hint: { key: 'launchpad:package-bugs', label: 'Package latest bugs' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      expect(launchpadHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the branch feed for a Bazaar branch page', () => {
      const expected = [
        {
          uri: 'http://feeds.launchpad.net/~example/project/trunk/branch.atom',
          hint: { key: 'launchpad:branch', label: 'Branch' },
        },
        {
          uri: 'http://feeds.launchpad.net/announcements.atom',
          hint: { key: 'launchpad:announcements', label: 'Announcements' },
        },
        {
          uri: 'http://feeds.launchpad.net/bugs/latest-bugs.atom',
          hint: { key: 'launchpad:bugs', label: 'Latest bugs' },
        },
      ]

      const entries = launchpadHandler.resolve(
        'https://code.launchpad.net/~example/project/trunk',
        {},
      )

      expect(entries).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the project announcements key for a project announcements feed over https', () => {
      const value = 'https://feeds.launchpad.net/example/announcements.atom'
      const expected: DiscoverUriHint = {
        key: 'launchpad:project-announcements',
        label: 'Project announcements',
      }

      expect(launchpadHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a source package branch feed as itself', async () => {
      const value = 'http://feeds.launchpad.net/~example/distro/series/package/branch/branch.atom'
      const options = {
        ...defaultPlatformOptions,
        handlers: [launchpadHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: {
            key: 'launchpad:branch',
            label: 'Branch',
          },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
