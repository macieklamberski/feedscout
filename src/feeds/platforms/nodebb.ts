import { execOn, includesAnyOf } from 'trousse'
import { nodebb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { hasElementWithId } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, topic.
// Handler needed for: popular, recent.

// The page config prints the install's sub-path, such as `/forum`, and an empty one at the root.
const relativePathRegex = /"relative_path":"(?<relativePath>\/[^"]*)"/

const feeds = withHintLabels(nodebb.feeds)

// NodeBB prints this script on every page it renders. An admin can change the powered-by header.
export const isNodebbHtml = (content: string): boolean => {
  return hasElementWithId(content, 'ajaxify-data')
}

export const isNodebbHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-powered-by'), 'nodebb')
}

export const getNodebbBase = (content: string | undefined): string => {
  return execOn(relativePathRegex, content)?.groups?.relativePath ?? ''
}

export const nodebbHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isNodebbHtml, headers: isNodebbHeaders })) {
      return false
    }

    return nodebb.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = nodebb.pages.readUrl(url, { isAnyHost: true, base: getNodebbBase(content) })

    if (!page) {
      return []
    }

    const { scheme, host, base } = page.values
    const site = { scheme, host, base }

    if (page.key === 'topic' && page.values.categoryId) {
      return [
        feeds.getFeedEntry('topic', { values: { ...site, topicId: page.values.topicId } }),
        feeds.getFeedEntry('category', { values: { ...site, categoryId: page.values.categoryId } }),
        feeds.getFeedEntry('recent', { values: site }),
        feeds.getFeedEntry('popular', { values: site }),
      ]
    }

    if (page.key === 'topic') {
      return [
        feeds.getFeedEntry('topic', { values: { ...site, topicId: page.values.topicId } }),
        feeds.getFeedEntry('recent', { values: site }),
        feeds.getFeedEntry('popular', { values: site }),
      ]
    }

    if (page.key === 'category') {
      return [
        feeds.getFeedEntry('category', { values: { ...site, categoryId: page.values.categoryId } }),
        feeds.getFeedEntry('recent', { values: site }),
        feeds.getFeedEntry('popular', { values: site }),
      ]
    }

    return [
      feeds.getFeedEntry('recent', { values: site }),
      feeds.getFeedEntry('popular', { values: site }),
    ]
  },
}
