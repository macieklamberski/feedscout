import { isPresent } from 'trousse'
import { sourceforge } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: bugs, user.
// Handler needed for: activity, discussion, files, news, project-feed, user-tool.

const feeds = withHintLabels(sourceforge.feeds)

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
    return sourceforge.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = sourceforge.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page

    // A user page, under /u/, belongs to no project.
    if (page.key === 'user') {
      const { user } = page.values

      return [
        feeds.getFeedEntry('user', { values: { user }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('user', { values: { user }, rawValues, format: 'atom' }),
      ].filter(isPresent)
    }

    if (page.key === 'user-tool') {
      const { user, tool } = page.values

      return [
        feeds.getFeedEntry('user', { values: { user }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('user', { values: { user }, rawValues, format: 'atom' }),
        feeds.getFeedEntry('user-tool', { values: { user, tool }, rawValues, format: 'rss' }),
        feeds.getFeedEntry('user-tool', { values: { user, tool }, rawValues, format: 'atom' }),
      ].filter(isPresent)
    }

    const { project } = page.values

    // A files page links the feed of its folder, as `rss?path=/Win64` on `files/Win64/`.
    if (page.key === 'files') {
      const { path } = page.values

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
        feeds.getFeedEntry('files-folder', { values: { project, path }, rawValues }),
      ].filter(isPresent)
    }

    if (page.key === 'thread') {
      const { forum, thread } = page.values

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

    if (page.key === 'forum') {
      const { forum } = page.values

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

    const tool = page.key === 'tool' || page.key === 'tool-page' ? page.values.tool : undefined
    // A page feed sits one segment below its tool, as a wiki page or a ticket. A deeper path, as a
    // code tree, links the tool feed only.
    const toolPage = page.key === 'tool-page' ? page.values.page : undefined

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
          values: { project, tool, page: toolPage },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('tool-page', {
          values: { project, tool, page: toolPage },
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
        values: { project, tool, page: toolPage },
        rawValues,
        format: 'rss',
      }),
      feeds.getFeedEntry('tool-page', {
        values: { project, tool, page: toolPage },
        rawValues,
        format: 'atom',
      }),
    ].filter(isPresent)
  },

  getFeedHint: feeds.getFeedHint,
}
