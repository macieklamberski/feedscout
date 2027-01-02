import { funkwhale } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { hasElementWithId, hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type FunkwhaleUrl =
  { kind: 'channel'; channel: string } | { kind: 'remote-channel'; name: string; domain: string }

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
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isFunkwhaleHtml })) {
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
      return [
        feeds.getFeedEntry('channel', {
          values: { instance: parsed.domain, channel: parsed.name },
          rawValues: { channel: rawValues?.name },
        }),
      ]
    }

    return [
      feeds.forSite(url)?.getFeedEntry('channel', {
        values: { channel: parsed.channel },
        rawValues: { channel: rawValues?.channel },
      }),
    ]
  },
}
