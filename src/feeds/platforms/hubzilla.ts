import { hubzilla } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type HubzillaUrl = { kind: 'channel'; channel: string }

const feeds = withHintLabels(hubzilla.feeds)

// A custom theme can drop the generator, while core prints `var zid` in every page head.
export const isHubzillaHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'hubzilla') || content.includes('var zid =')
}

export const parseHubzillaUrl = (url: string): HubzillaUrl | undefined => {
  const page = hubzilla.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  return { kind: 'channel', channel: page.values.channel }
}

export const hubzillaHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isHubzillaHtml }, url)) {
      return false
    }

    return parseHubzillaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHubzillaUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const read = hubzilla.pages.readUrl(url, { isAnyHost: true })
    const values = { base: read?.values.base, channel: parsed.channel }

    return [page.getFeedEntry('channel', { values, rawValues: read?.rawValues })]
  },
}
