import { fluxbb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasElementWithId, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: forum, topic.
// Handler needed for: posts.

export type FluxbbUrl =
  | { kind: 'forum'; boardPath: string; forumId: string }
  | { kind: 'topic'; boardPath: string; topicId: string }
  | { kind: 'board'; boardPath: string }

// Each id of a pair alone is a plausible id on an unrelated page.
const templateIds = ['brdheader', 'brdmain']
// `header.php` and `footer.php` print these whatever template the board uses.
const coreIds = ['brdmenu', 'brdfooter']

const feeds = withHintLabels(fluxbb.feeds)

export const isFluxbbHtml = (content: string): boolean => {
  return (
    templateIds.every((id) => hasElementWithId(content, id)) ||
    coreIds.every((id) => hasElementWithId(content, id))
  )
}

export const parseFluxbbUrl = (url: string): FluxbbUrl | undefined => {
  const page = fluxbb.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const boardPath = (page.values.base ?? []).map((segment) => `/${segment}`).join('')

  if (page.key === 'forum') {
    return { kind: 'forum', boardPath, forumId: page.values.forumId }
  }

  if (page.key === 'topic') {
    return { kind: 'topic', boardPath, topicId: page.values.topicId }
  }

  return { kind: 'board', boardPath }
}

export const fluxbbHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isFluxbbHtml }, url)) {
      return false
    }

    return parseFluxbbUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseFluxbbUrl(url)
    const page = fluxbb.pages.readUrl(url, { isAnyHost: true })

    if (!parsed || !page) {
      return []
    }

    const { values, rawValues } = page

    if (parsed.kind === 'forum') {
      return [
        feeds.getFeedEntry('forum', { values, rawValues }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      ]
    }

    if (parsed.kind === 'topic') {
      return [
        feeds.getFeedEntry('topic', { values, rawValues }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
    ]
  },
}
