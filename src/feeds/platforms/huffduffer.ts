import { getPathSegments, getQueryParam, isAnyOf, isHostOf, parseUrl } from 'trousse'
import { huffduffer } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { digitsRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: huffduffs.
// Handler needed for: new, popular, related.

export type HuffdufferUrl =
  | { kind: 'profile'; username: string }
  | { kind: 'huffduff'; username: string; id: string }
  | { kind: 'related'; username: string; id: string }
  | { kind: 'collective'; username: string }
  | { kind: 'home' }
  | { kind: 'popular' }
  | { kind: 'search'; query?: string }

const hosts = huffduffer.hosts.exact

const feeds = withHintLabels(huffduffer.feeds)

export const parseHuffdufferUrl = (url: string): HuffdufferUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [username, section, subsection] = getPathSegments(url)

  if (!username) {
    return { kind: 'home' }
  }

  if (isAnyOf(username, 'popular')) {
    return { kind: 'popular' }
  }

  if (isAnyOf(username, 'search')) {
    return { kind: 'search', query: getQueryParam(parseUrl(url), 'q') }
  }

  if (isAnyOf(section, 'collective')) {
    return { kind: 'collective', username }
  }

  if (section && digitsRegex.test(section) && isAnyOf(subsection, 'related')) {
    return { kind: 'related', username, id: section }
  }

  if (section && digitsRegex.test(section)) {
    return { kind: 'huffduff', username, id: section }
  }

  return { kind: 'profile', username }
}

export const huffdufferHandler: PlatformHandler = {
  match: (url) => {
    return parseHuffdufferUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = parseHuffdufferUrl(url)

    if (!page) {
      return []
    }

    const rawValues = huffduffer.pages.readUrl(url)?.rawValues

    // The new and popular lists need no value from the page, so every page builds them after its
    // own feeds.
    if (page.kind === 'home') {
      return [
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.kind === 'popular') {
      return [
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
      ]
    }

    if (page.kind === 'search') {
      if (!page.query) {
        return [
          feeds.getFeedEntry('new', { format: 'rss' }),
          feeds.getFeedEntry('new', { format: 'atom' }),
          feeds.getFeedEntry('new', { format: 'json' }),
          feeds.getFeedEntry('popular', { format: 'rss' }),
          feeds.getFeedEntry('popular', { format: 'atom' }),
          feeds.getFeedEntry('popular', { format: 'json' }),
        ]
      }

      return [
        feeds.getFeedEntry('search', { values: { query: page.query }, format: 'rss' }),
        feeds.getFeedEntry('search', { values: { query: page.query }, format: 'atom' }),
        feeds.getFeedEntry('search', { values: { query: page.query }, format: 'json' }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.kind === 'collective') {
      return [
        feeds.getFeedEntry('collective', {
          values: { username: page.username },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('collective', {
          values: { username: page.username },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('collective', {
          values: { username: page.username },
          rawValues,
          format: 'json',
        }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.kind === 'profile') {
      return [
        feeds.getFeedEntry('huffduffs', {
          values: { username: page.username },
          rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('huffduffs', {
          values: { username: page.username },
          rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('huffduffs', {
          values: { username: page.username },
          rawValues,
          format: 'json',
        }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    const params = { username: page.username, id: page.id }

    if (page.kind === 'related') {
      return [
        feeds.getFeedEntry('related', { values: params, rawValues, format: 'rss' }),
        feeds.getFeedEntry('related', { values: params, rawValues, format: 'atom' }),
        feeds.getFeedEntry('related', { values: params, rawValues, format: 'json' }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    return [
      feeds.getFeedEntry('related', { values: params, rawValues, format: 'rss' }),
      feeds.getFeedEntry('related', { values: params, rawValues, format: 'atom' }),
      feeds.getFeedEntry('related', { values: params, rawValues, format: 'json' }),
      feeds.getFeedEntry('huffduffs', { values: params, rawValues, format: 'rss' }),
      feeds.getFeedEntry('huffduffs', { values: params, rawValues, format: 'atom' }),
      feeds.getFeedEntry('huffduffs', { values: params, rawValues, format: 'json' }),
      feeds.getFeedEntry('new', { format: 'rss' }),
      feeds.getFeedEntry('new', { format: 'atom' }),
      feeds.getFeedEntry('new', { format: 'json' }),
      feeds.getFeedEntry('popular', { format: 'rss' }),
      feeds.getFeedEntry('popular', { format: 'atom' }),
      feeds.getFeedEntry('popular', { format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
