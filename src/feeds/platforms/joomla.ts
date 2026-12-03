import { parseUrl } from 'trousse'
import { joomla } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type JoomlaUrl = { kind: 'view'; path: string }

const feeds = withHintLabels(joomla.feeds)

// Templates such as Helix Ultimate rewrite the generator to a string that only
// contains `Joomla!`, while every Joomla 3, 4 and 5 page ships the script options.
export const isJoomlaHtml = (content: string): boolean => {
  return (
    hasMetaContent(content, 'generator', 'Joomla!') || content.includes('joomla-script-options')
  )
}

export const parseJoomlaUrl = (url: string): JoomlaUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  return { kind: 'view', path: parsedUrl.pathname }
}

export const joomlaHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isJoomlaHtml }, url)) {
      return false
    }

    return parseJoomlaUrl(url) !== undefined
  },

  resolve: (url) => {
    const view = joomla.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!view || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('view', {
        values: view.values,
        rawValues: view.rawValues,
        format: 'rss',
      }),
      pageFeeds.getFeedEntry('view', {
        values: view.values,
        rawValues: view.rawValues,
        format: 'atom',
      }),
    ]
  },
}
