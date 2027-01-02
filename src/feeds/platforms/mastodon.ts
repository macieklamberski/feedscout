import { includesAnyOf } from 'trousse'
import { mastodon } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, hasClass, hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: tagged.
// Handler needed for: media, posts, replies, tag.

const feeds = withHintLabels(mastodon.feeds)

// An instance can serve no generator meta, so the `<div class="app-holder" id="mastodon">` app
// root is matched too. A bare `mastodon` id is a common social-link id on blogs.
export const isMastodonHtml = (content: string): boolean => {
  if (hasMetaContent(content, 'generator', 'Mastodon')) {
    return true
  }

  const appRoot = findElement(content, (element) => {
    return element.name === 'div' && element.attribs.id === 'mastodon'
  })

  return hasClass(appRoot, 'app-holder')
}

export const isMastodonHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('server'), 'mastodon')
}

export const mastodonHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!mastodon.pages.readUrl(url, { isAnyHost: true })) {
      return false
    }

    return hasMarker(content, headers, { html: isMastodonHtml, headers: isMastodonHeaders })
  },

  resolve: (url) => {
    const page = mastodon.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { rawValues } = page

    if (page.key === 'replies') {
      return [
        pageFeeds.getFeedEntry('replies', { values: page.values, rawValues }),
        pageFeeds.getFeedEntry('posts', { values: page.values, rawValues }),
      ]
    }

    if (page.key === 'media') {
      return [
        pageFeeds.getFeedEntry('media', { values: page.values, rawValues }),
        pageFeeds.getFeedEntry('posts', { values: page.values, rawValues }),
      ]
    }

    if (page.key === 'tagged') {
      return [
        pageFeeds.getFeedEntry('tagged', { values: page.values, rawValues }),
        pageFeeds.getFeedEntry('posts', { values: { username: page.values.username }, rawValues }),
      ]
    }

    if (page.key === 'profile') {
      return [pageFeeds.getFeedEntry('posts', { values: page.values, rawValues })]
    }

    return [pageFeeds.getFeedEntry('tag', { values: page.values, rawValues })]
  },
}
