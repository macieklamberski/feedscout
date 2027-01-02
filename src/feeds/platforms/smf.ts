import { anyWordMatchesAnyOf, execOn } from 'trousse'
import { smf } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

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
const getBoardId = (url: string, content: string, readLink: ReadLinkFn): string | undefined => {
  const urlBoardId = readBoardId(url)

  if (urlBoardId) {
    return urlBoardId
  }

  const indexLink = findElement(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['index'])
  })

  const href = readLinkAttribute(indexLink, 'href', readLink)

  if (!href) {
    return
  }

  return readBoardId(href)
}

const getSmfPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): SmfPage | undefined => {
  const scriptUrl = execOn(scriptUrlRegex, content)?.[1]

  if (!content || !scriptUrl) {
    return
  }

  // A guest without cookies gets the script URL with a `PHPSESSID` query appended.
  const script = smf.pages.readUrl(readLink(scriptUrl) ?? '', {
    isAnyHost: true,
  })

  if (!script) {
    return
  }

  const { scheme, host, base } = script.values

  return { scheme, host, base, boardId: getBoardId(url, content, readLink) }
}

export const smfHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isSmfHtml })
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getSmfPage(url, content, getReadLink(url, context))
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
