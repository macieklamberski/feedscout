import { getQueryParam, parseUrl } from 'trousse'
import { joomla } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type JoomlaUrl = { kind: 'view'; path: string }

// A site without search-engine friendly URLs names the view in the query, as in
// `index.php?option=com_content&view=category&id=8`.
const routingParams = ['option', 'view', 'layout', 'id', 'catid', 'Itemid', 'lang']

const feeds = withHintLabels(joomla.feeds)

// Templates such as Helix Ultimate rewrite the generator to a string that only
// contains `Joomla!`, while every Joomla 3, 4 and 5 page ships the script options.
export const isJoomlaHtml = (content: string): boolean => {
  return (
    hasMetaContent(content, 'generator', 'Joomla!') || content.includes('joomla-script-options')
  )
}

const getRoutingParams = (searchParams: URLSearchParams): Record<string, string> => {
  const params: Record<string, string> = {}

  if (getQueryParam(searchParams, 'option') === undefined) {
    return params
  }

  for (const name of routingParams) {
    const value = getQueryParam(searchParams, name)

    if (value) {
      params[name] = value
    }
  }

  return params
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
    if (!hasMarker(content, headers, { html: isJoomlaHtml })) {
      return false
    }

    return parseJoomlaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsedUrl = parseUrl(url)
    const view = joomla.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!parsedUrl || !view || !pageFeeds) {
      return []
    }

    // The table reads the routing parameters in their own case only.
    const params = { ...view.values, ...getRoutingParams(parsedUrl.searchParams) }

    return [
      pageFeeds.getFeedEntry('view', { values: params, rawValues: view.rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('view', { values: params, rawValues: view.rawValues, format: 'atom' }),
    ]
  },
}
