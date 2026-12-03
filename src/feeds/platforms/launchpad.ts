import { launchpad } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: branch, bug, package-bugs, person-bugs, project-announcements, project-branches, project-bugs, project-revisions.
// Handler needed for: announcements, bugs, person-branches, person-revisions.

// Launchpad serves its main site, Bugs and Code on separate hosts, and each answers with its
// own feeds for the same person or project.
type LaunchpadApplication = 'main' | 'bugs' | 'code'

export type LaunchpadUrl =
  | { kind: 'home'; application: 'main' | 'bugs' }
  | { kind: 'bug'; bugId: string }
  | { kind: 'branch'; owner: string; project: string; branch: string }
  | {
      kind: 'branch'
      owner: string
      distribution: string
      series: string
      sourcePackage: string
      branch: string
    }
  | { kind: 'sourcePackage'; distribution: string; sourcePackage: string }
  | { kind: 'person'; application: LaunchpadApplication; username: string }
  | { kind: 'project'; application: LaunchpadApplication; project: string }

const feeds = withHintLabels(launchpad.feeds)

export const parseLaunchpadUrl = (url: string): LaunchpadUrl | undefined => {
  const page = launchpad.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'home') {
    return { kind: 'home', application: 'main' }
  }

  if (page.key === 'bugsHome') {
    return { kind: 'home', application: 'bugs' }
  }

  if (page.key === 'bug') {
    return { kind: 'bug', bugId: page.values.bugId }
  }

  if (page.key === 'person') {
    return { kind: 'person', application: 'main', username: page.values.username }
  }

  if (page.key === 'bugsPerson') {
    return { kind: 'person', application: 'bugs', username: page.values.username }
  }

  if (page.key === 'codePerson') {
    return { kind: 'person', application: 'code', username: page.values.username }
  }

  if (page.key === 'project') {
    return { kind: 'project', application: 'main', project: page.values.project }
  }

  if (page.key === 'bugsProject') {
    return { kind: 'project', application: 'bugs', project: page.values.project }
  }

  if (page.key === 'codeProject') {
    return { kind: 'project', application: 'code', project: page.values.project }
  }

  if (page.key === 'sourcePackage') {
    const { distribution, sourcePackage } = page.values

    return { kind: 'sourcePackage', distribution, sourcePackage }
  }

  // Bazaar branches live at ~owner/project/branch or ~owner/distro/series/package/branch.
  const { owner, project, distribution, series, sourcePackage, branch } = page.values

  if (project) {
    return { kind: 'branch', owner, project, branch }
  }

  if (!distribution || !series || !sourcePackage) {
    return
  }

  return { kind: 'branch', owner, distribution, series, sourcePackage, branch }
}

export const launchpadHandler: PlatformHandler = {
  match: (url) => {
    return parseLaunchpadUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseLaunchpadUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = launchpad.pages.readUrl(url)?.rawValues

    // The site-wide announcements and bugs need no value from the page, so every page builds them
    // after its own feeds.
    if (parsed.kind === 'home' && parsed.application === 'main') {
      return [feeds.getFeedEntry('announcements'), feeds.getFeedEntry('bugs')]
    }

    if (parsed.kind === 'home') {
      return [feeds.getFeedEntry('bugs'), feeds.getFeedEntry('announcements')]
    }

    if (parsed.kind === 'bug') {
      return [
        feeds.getFeedEntry('bug', { values: parsed, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (parsed.kind === 'branch') {
      return [
        feeds.getFeedEntry('branch', { values: parsed, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (parsed.kind === 'sourcePackage') {
      return [
        feeds.getFeedEntry('package-bugs', { values: parsed, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (parsed.kind === 'project') {
      const { application, project } = parsed

      if (application === 'bugs') {
        return [
          feeds.getFeedEntry('project-bugs', { values: { project }, rawValues }),
          feeds.getFeedEntry('announcements'),
          feeds.getFeedEntry('bugs'),
        ]
      }

      if (application === 'code') {
        return [
          feeds.getFeedEntry('project-branches', { values: { project }, rawValues }),
          feeds.getFeedEntry('project-revisions', { values: { project }, rawValues }),
          feeds.getFeedEntry('announcements'),
          feeds.getFeedEntry('bugs'),
        ]
      }

      return [
        feeds.getFeedEntry('project-announcements', { values: { project }, rawValues }),
        feeds.getFeedEntry('project-bugs', { values: { project }, rawValues }),
        feeds.getFeedEntry('project-branches', { values: { project }, rawValues }),
        feeds.getFeedEntry('project-revisions', { values: { project }, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    const { application, username } = parsed

    if (application === 'bugs') {
      return [
        feeds.getFeedEntry('person-bugs', { values: { username }, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    if (application === 'code') {
      return [
        feeds.getFeedEntry('person-branches', { values: { username }, rawValues }),
        feeds.getFeedEntry('person-revisions', { values: { username }, rawValues }),
        feeds.getFeedEntry('announcements'),
        feeds.getFeedEntry('bugs'),
      ]
    }

    return [
      feeds.getFeedEntry('person-bugs', { values: { username }, rawValues }),
      feeds.getFeedEntry('person-branches', { values: { username }, rawValues }),
      feeds.getFeedEntry('person-revisions', { values: { username }, rawValues }),
      feeds.getFeedEntry('announcements'),
      feeds.getFeedEntry('bugs'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
