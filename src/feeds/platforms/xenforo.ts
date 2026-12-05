import { getAnyOf, getOrigin, parseUrl } from 'trousse'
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

// The board feed sits under the same route prefix as the forums. A page outside a
// forum does not carry the prefix, and a board that renamed its route can answer on both.
const routePrefixes = ['forums', 'f']

// XF2 serves a forum at `/f/{slug.id}` or, on the default route, `/forums/{slug.id}`.
const forumPathRegex = /\/(?<route>f|forums)\/(?<forumPath>[^/]+\.\d+)(?:\/|$)/i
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
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const forumMatch = parsedUrl.pathname.match(forumPathRegex)
  const route = getAnyOf(forumMatch?.groups?.route, routePrefixes)
  const page = xenforo.pages.readUrl(url, { isAnyHost: true })

  // A board is routinely mounted under a sub-path such as `/community`, in front of the route.
  if (forumMatch && route && page?.key === 'forum') {
    const basePath = parsedUrl.pathname.slice(0, forumMatch.index)

    return { kind: 'forum', basePath, route, forumPath: page.values.forumPath }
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
    if (!hasMarker(content, headers, { html: isXenforoHtml })) {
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

    const root = `${origin}${page.basePath}`

    if (page.kind === 'forum') {
      return [
        feeds.getFeedEntry('forum', {
          values: { root, route: page.route, forumPath: page.forumPath },
          rawValues: xenforo.pages.readUrl(url, { isAnyHost: true })?.rawValues,
        }),
        feeds.getFeedEntry('site', { values: { root, route: page.route } }),
      ]
    }

    return [feeds.getFeedSpellings('site', { values: { root } })]
  },
}
