import { getOrigin, includesAnyOf } from 'trousse'
import { nodebb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, topic.
// Handler needed for: popular, recent.

// The page config prints the install's sub-path, such as `/forum`, and an empty one at the root.
const relativePathRegex = /"relative_path":"(?<relativePath>\/[^"]*)"/

const feeds = withHintLabels(nodebb.feeds)

export const isNodebbHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-powered-by'), 'nodebb')
}

export const getNodebbSiteUrl = (url: string, content: string | undefined): string | undefined => {
  const origin = getOrigin(url)

  if (!origin) {
    return
  }

  const relativePath = content?.match(relativePathRegex)?.groups?.relativePath ?? ''

  return `${origin}${relativePath}`
}

export const nodebbHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isNodebbHeaders }, url)) {
      return false
    }

    return nodebb.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, content) => {
    const page = nodebb.pages.readUrl(url, { isAnyHost: true })
    const root = getNodebbSiteUrl(url, content)

    if (!page || !root) {
      return []
    }

    if (page.key === 'topic' && page.values.categoryId) {
      return [
        feeds.getFeedEntry('topic', { values: { root, topicId: page.values.topicId } }),
        feeds.getFeedEntry('category', { values: { root, categoryId: page.values.categoryId } }),
        feeds.getFeedEntry('recent', { values: { root } }),
        feeds.getFeedEntry('popular', { values: { root } }),
      ]
    }

    if (page.key === 'topic') {
      return [
        feeds.getFeedEntry('topic', { values: { root, topicId: page.values.topicId } }),
        feeds.getFeedEntry('recent', { values: { root } }),
        feeds.getFeedEntry('popular', { values: { root } }),
      ]
    }

    if (page.key === 'category') {
      return [
        feeds.getFeedEntry('category', { values: { root, categoryId: page.values.categoryId } }),
        feeds.getFeedEntry('recent', { values: { root } }),
        feeds.getFeedEntry('popular', { values: { root } }),
      ]
    }

    return [
      feeds.getFeedEntry('recent', { values: { root } }),
      feeds.getFeedEntry('popular', { values: { root } }),
    ]
  },
}
