import { funkwhale } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getHostOrigin, hasElementWithId, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type FunkwhaleUrl =
  | { kind: 'channel'; channel: string }
  | { kind: 'remote-channel'; name: string; domain: string }

const feeds = withHintLabels(funkwhale.feeds)

export const isFunkwhaleHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Funkwhale') || hasElementWithId(content, 'fake-app')
}

export const parseFunkwhaleUrl = (url: string): FunkwhaleUrl | undefined => {
  const page = funkwhale.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  if (page.key === 'remote-channel') {
    return { kind: 'remote-channel', name: page.values.name, domain: page.values.domain }
  }

  return { kind: 'channel', channel: page.values.channel }
}

export const funkwhaleHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isFunkwhaleHtml }, url)) {
      return false
    }

    return parseFunkwhaleUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseFunkwhaleUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = funkwhale.pages.readUrl(url, { isAnyHost: true })?.rawValues

    // A remote channel has its feed on its own instance only.
    if (parsed.kind === 'remote-channel') {
      const remoteFeeds = feeds.forSite(getHostOrigin(parsed.domain) ?? '')

      if (!remoteFeeds) {
        return []
      }

      return [
        remoteFeeds.getFeedEntry('channel', {
          values: { channel: parsed.name },
          rawValues: { channel: rawValues?.name },
        }),
      ]
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('channel', {
        values: { channel: parsed.channel },
        rawValues: { channel: rawValues?.channel },
      }),
    ]
  },
}
