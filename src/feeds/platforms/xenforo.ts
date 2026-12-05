import { getOrigin, parseUrl } from 'trousse'
import { xenforo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type XenforoUrl =
  | { kind: 'forum'; basePath: string; route: string; forumPath: string }
  | { kind: 'board' }
export type XenforoPage =
  | { kind: 'forum'; basePath: string; route: string; forumPath: string }
  | { kind: 'board'; basePath: string }

// XF2 prints the path the board is mounted under in its script config.
const basePathRegex = /\bbasePath:\s*'(?<basePath>(?:\/[^'/]+)*)\/?'/

// XF2 puts `id="XF"` on the html element and XF1 put `id="XenForo"` there.
const appRootIds = ['XF', 'XenForo']

const feeds = withHintLabels(xenforo.feeds)

export const isXenforoHtml = (content: string): boolean => {
  const root = findElement(content, (element) => {
    return element.name === 'html' && appRootIds.includes(element.attribs.id ?? '')
  })

  return root !== undefined
}

const getConfigBasePath = (url: string, content: string | undefined): string => {
  const basePath = content?.match(basePathRegex)?.groups?.basePath

  const pathname = parseUrl(url)?.pathname

  // The path counts only when it holds the page.
  if (!basePath || !pathname || !`${pathname}/`.startsWith(`${basePath}/`)) {
    return ''
  }

  return basePath
}

export const parseXenforoUrl = (url: string): XenforoUrl | undefined => {
  if (!parseUrl(url)) {
    return
  }

  const page = xenforo.pages.readUrl(url, { isAnyHost: true })

  // A board is routinely mounted under a sub-path such as `/community`, in front of the route.
  // The board feed sits under the same route prefix as the forums, which the row names.
  if (page?.key === 'forum' && page.row.variant) {
    const base = page.rawValues?.base
    const basePath = Array.isArray(base) ? `/${base.join('/')}` : ''

    return { kind: 'forum', basePath, route: page.row.variant, forumPath: page.values.forumPath }
  }

  return { kind: 'board' }
}

export const getXenforoPage = (
  url: string,
  content: string | undefined,
): XenforoPage | undefined => {
  const parsed = parseXenforoUrl(url)

  if (!parsed) {
    return
  }

  if (parsed.kind === 'forum') {
    return parsed
  }

  return { kind: 'board', basePath: getConfigBasePath(url, content) }
}

export const xenforoHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isXenforoHtml }, url)) {
      return false
    }

    return parseXenforoUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getXenforoPage(url, content)

    if (!page) {
      return []
    }

    const origin = getOrigin(url)

    if (!origin) {
      return []
    }

    if (page.kind === 'forum') {
      const match = xenforo.pages.readUrl(url, { isAnyHost: true })
      const values = { ...match?.values, route: page.route }

      return [
        feeds.getFeedEntry('forum', { values, rawValues: match?.rawValues }),
        feeds.getFeedEntry('site', { values }),
      ]
    }

    return [feeds.getFeedSpellings('site', { values: { root: `${origin}${page.basePath}` } })]
  },
}
