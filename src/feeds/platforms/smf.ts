import { execOn } from 'trousse'
import { smf } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: board.
// Handler needed for: posts.

export type SmfPage = {
  scheme: string
  host: string
  base?: Array<string>
  boardId?: string
}

const scriptUrlRegex = /var smf_scripturl = "([^"]+)"/

const feeds = withHintLabels(smf.feeds)

// Core prints both script variables in every page head whatever the theme, from SMF 1.1 to 2.1.
export const isSmfHtml = (content: string): boolean => {
  return scriptUrlRegex.test(content) && content.includes('var smf_theme_url = "')
}

const readBoardId = (url: string | undefined): string | undefined => {
  const page = smf.pages.readUrl(url ?? '', { isAnyHost: true })

  if (page?.key === 'board') {
    return page.values.board
  }
}

// A board page and a topic page both link their board as `rel="index"`.
const getBoardId = (
  url: string,
  content: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const urlBoardId = readBoardId(url)

  if (urlBoardId) {
    return urlBoardId
  }

  const indexLink = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'index'
  })

  const href = indexLink?.attribs.href

  if (!href) {
    return
  }

  return readBoardId(repairAndResolveUrl(href, url, resolveUrlFn))
}

const getSmfPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): SmfPage | undefined => {
  const scriptUrl = execOn(scriptUrlRegex, content)?.[1]

  if (!content || !scriptUrl) {
    return
  }

  // A guest without cookies gets the script URL with a `PHPSESSID` query appended.
  const script = smf.pages.readUrl(repairAndResolveUrl(scriptUrl, url, resolveUrlFn) ?? '', {
    isAnyHost: true,
  })

  if (!script) {
    return
  }

  const { scheme, host, base } = script.values

  return { scheme, host, base, boardId: getBoardId(url, content, resolveUrlFn) }
}

export const smfHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isSmfHtml }, url)
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getSmfPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { boardId, ...root } = page

    if (boardId) {
      const params = { ...root, board: boardId }

      return [
        pageFeeds.getFeedEntry('board', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('board', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values: root, format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { values: root, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { values: root, format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { values: root, format: 'atom' }),
    ]
  },
}
