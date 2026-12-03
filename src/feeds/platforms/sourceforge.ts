import { isPresent } from 'trousse'
import { sourceforge } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: bugs.
// Handler needed for: activity, discussion, files, news, project-feed.

// A discussion page names its forum and thread, a tool page its tool and page, and a files page its
// folder.
export type SourceforgeUrl = {
  kind: 'project'
  project: string
  forum?: string
  thread?: string
  tool?: string
  page?: string
  path?: string
}

const feeds = withHintLabels(sourceforge.feeds)

export const parseSourceforgeUrl = (url: string): SourceforgeUrl | undefined => {
  const page = sourceforge.pages.readUrl(url)

  if (!page) {
    return
  }

  const { project } = page.values

  // A files page links the feed of its folder, as `rss?path=/Win64` on `files/Win64/`.
  if (page.key === 'files') {
    return { kind: 'project', project, path: `/${page.values.path}` }
  }

  if (page.key === 'thread') {
    return { kind: 'project', project, forum: page.values.forum, thread: page.values.thread }
  }

  if (page.key === 'forum') {
    return { kind: 'project', project, forum: page.values.forum }
  }

  // A page feed sits one segment below its tool, as a wiki page or a ticket. A deeper path, as a
  // code tree, links the tool feed only.
  if (page.key === 'tool-page') {
    return { kind: 'project', project, tool: page.values.tool, page: page.values.page }
  }

  if (page.key === 'tool') {
    return { kind: 'project', project, tool: page.values.tool }
  }

  return { kind: 'project', project }
}

// A tool with rows of its own, as `bugs` or `news`, is read by them, and its feeds are among the
// project's.
const isGenericTool = (project: string, tool: string): boolean => {
  const toolFeedUrl = feeds.getFeedUrl('tool', { values: { project, tool }, format: 'rss' })

  if (!toolFeedUrl) {
    return false
  }

  return feeds.getFeedHint(toolFeedUrl)?.key === 'sourceforge:tool'
}

export const sourceforgeHandler: PlatformHandler = {
  match: (url) => {
    return parseSourceforgeUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseSourceforgeUrl(url)

    if (!parsed) {
      return []
    }

    const { project, forum, thread, tool, page, path } = parsed
    const rawValues = sourceforge.pages.readUrl(url)?.rawValues

    if (path) {
      return [
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('files', { values: { project }, rawValues }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'atom' }),
        // The row writes the slash that leads the folder path.
        feeds.getFeedEntry('files-folder', { values: { project, path: path.slice(1) }, rawValues }),
      ].filter(isPresent)
    }

    if (thread) {
      return [
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('files', { values: { project }, rawValues }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('discussion-thread', {
          values: { project, forum, thread },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('discussion-thread', {
          values: { project, forum, thread },
          rawValues,
          format: 'atom',
        }),
      ].filter(isPresent)
    }

    if (forum) {
      return [
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('files', { values: { project }, rawValues }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('discussion-forum', {
          values: { project, forum },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('discussion-forum', {
          values: { project, forum },
          rawValues,
          format: 'atom',
        }),
      ].filter(isPresent)
    }

    // A tool every project has serves its own feed, and a page of any tool serves the page's.
    if (tool && isGenericTool(project, tool)) {
      return [
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('files', { values: { project }, rawValues }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('tool', { values: { project, tool }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('tool', { values: { project, tool }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('tool-page', {
          values: { project, tool, page },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('tool-page', {
          values: { project, tool, page },
          rawValues,
          format: 'atom',
        }),
      ].filter(isPresent)
    }

    return [
      feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('activity', { values: { project }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('project-feed', { values: { project }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('files', { values: { project }, rawValues }),
      feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('news', { values: { project }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('discussion', { values: { project }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'rss' }),
      feeds.getFeedEntry('bugs', { values: { project }, rawValues, format: 'atom' }),
      feeds.getFeedEntry('tool-page', {
        values: { project, tool, page },
        rawValues,
        format: 'rss',
      }),
      feeds.getFeedEntry('tool-page', {
        values: { project, tool, page },
        rawValues,
        format: 'atom',
      }),
    ].filter(isPresent)
  },

  getFeedHint: feeds.getFeedHint,
}
