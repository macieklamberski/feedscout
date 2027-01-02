import { pleroma } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, getScriptText, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler adds formats for: posts (rss).

export type PleromaUrl = { kind: 'profile'; username: string }

const apiPath = '/api/pleroma/'

const feeds = withHintLabels(pleroma.feeds)

// The frontend preloads its config from the API, and older releases inline that response in the
// `initial-results` script, keyed by its path.
export const isPleromaHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (hasRowText(content, readLink, pleroma.pages, 'api')) {
    const preload = findElement(content, (element) => {
      const href = readLinkAttribute(element, 'href', readLink) ?? ''

      return (
        element.name === 'link' && pleroma.pages.readUrl(href, { isAnyHost: true })?.key === 'api'
      )
    })

    if (preload) {
      return true
    }
  }

  return getScriptText(content, 'initial-results')?.includes(`"${apiPath}`) ?? false
}

// The frontend serves the same profile at /users/{name}, /{name} and /@{name}.
export const parsePleromaUrl = (url: string): PleromaUrl | undefined => {
  const page = pleroma.pages.readUrl(url, { isAnyHost: true })

  if (page?.key !== 'profile') {
    return
  }

  return { kind: 'profile', username: page.values.username }
}

export const pleromaHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isPleromaHtml }, getReadLink(url, context))) {
      return false
    }

    return parsePleromaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePleromaUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsed || !pageFeeds) {
      return []
    }

    const params = { username: parsed.username }
    const rawValues = pleroma.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [
      pageFeeds.getFeedEntry('posts', { values: params, rawValues, format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { values: params, rawValues, format: 'rss' }),
    ]
  },
}
