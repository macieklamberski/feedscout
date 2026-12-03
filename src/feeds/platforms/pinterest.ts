import { isAnyOf, isHostOf, isRegion, parseUrl } from 'trousse'
import { pinterest } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: pins.

export type PinterestUrl =
  | { kind: 'user'; username: string }
  | { kind: 'tab'; username: string }
  | { kind: 'board'; username: string; board: string }

export const hosts = pinterest.hosts.exact
const domains = pinterest.hosts.tenant

// Profile tabs of a user, which name the user, not a board.
const userSubpaths = ['pins', 'boards', '_saved', '_created', 'followers', 'following']

const feeds = withHintLabels(pinterest.feeds)

// A country site such as pinterest.co.uk redirects to its label on pinterest.com, uk.pinterest.com,
// which serves the same profiles and boards.
const isPinterestHost = (parsedUrl: URL): boolean => {
  return isHostOf(parsedUrl, hosts) || isRegion(getTenantSubdomain(parsedUrl, domains) ?? '')
}

export const parsePinterestUrl = (url: string): PinterestUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !isPinterestHost(parsedUrl)) {
    return
  }

  const page = pinterest.pages.readUrl(url)

  if (!page) {
    return
  }

  const { username } = page.values

  if (page.key === 'user') {
    return { kind: 'user', username }
  }

  const { board } = page.values

  if (isAnyOf(board, userSubpaths)) {
    return { kind: 'tab', username }
  }

  return { kind: 'board', username, board }
}

export const pinterestHandler: PlatformHandler = {
  match: (url) => {
    return parsePinterestUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePinterestUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = pinterest.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'board') {
      const params = { username: parsed.username, board: parsed.board }

      return [feeds.getFeedEntry('board', { values: params, rawValues })]
    }

    return [feeds.getFeedEntry('pins', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
