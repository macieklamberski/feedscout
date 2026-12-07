import { launchpad } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: branch, bug, package-bugs, person-bugs, project-announcements, project-branches, project-bugs, project-revisions.
// Handler needed for: announcements, bugs, person-branches, person-revisions.

const feeds = withHintLabels(launchpad.feeds)

export const launchpadHandler: PlatformHandler = {
  match: (url) => {
    return launchpad.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = launchpad.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    // Launchpad serves its main site, Bugs and Code on separate hosts, and each answers with its
    // own feeds for the same person or project. The site-wide announcements and bugs need no
    // value from the page, so every page builds them after its own feeds.
    if (page.key === 'home') {
      return [feeds.getFeedEntry('announcements'), feeds.getFeedEntry('bugs')]
    }

    if (page.key === 'bugsHome') {
      return [feeds.getFeedEntry('bugs'), feeds.getFeedEntry('announcements')]
    }

    if (page.key === 'bug') {
      return [
        feeds.getFeedEntry('bug', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    // Bazaar branches live at ~owner/project/branch or ~owner/distro/series/package/branch.
    if (page.key === 'branch') {
      return [
        feeds.getFeedEntry('branch', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (page.key === 'sourcePackage') {
      return [
        feeds.getFeedEntry('package-bugs', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (page.key === 'bugsProject') {
      return [
        feeds.getFeedEntry('project-bugs', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (page.key === 'codeProject') {
      return [
        feeds.getFeedEntry('project-branches', { values, rawValues }),
        feeds.getFeedEntry('project-revisions', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (page.key === 'project') {
      return [
        feeds.getFeedEntry('project-announcements', { values, rawValues }),
        feeds.getFeedEntry('project-bugs', { values, rawValues }),
        feeds.getFeedEntry('project-branches', { values, rawValues }),
        feeds.getFeedEntry('project-revisions', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (page.key === 'bugsPerson') {
      return [
        feeds.getFeedEntry('person-bugs', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (page.key === 'codePerson') {
      return [
        feeds.getFeedEntry('person-branches', { values, rawValues }),
        feeds.getFeedEntry('person-revisions', { values, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    return [
      feeds.getFeedEntry('person-bugs', { values, rawValues }),
      feeds.getFeedEntry('person-branches', { values, rawValues }),
      feeds.getFeedEntry('person-revisions', { values, rawValues }),
      feeds.getFeedEntry('announcements'),
      feeds.getFeedEntry('bugs'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
