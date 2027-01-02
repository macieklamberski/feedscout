import { anyWordMatchesAnyOf, decodePathSegment, isAnyOf, isString } from 'trousse'
import { odysee } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: videos.

export type OdyseeUrl = { kind: 'channel'; name: string; claimId?: string }

export const hosts = odysee.hosts.exact

const feeds = withHintLabels(odysee.feeds)

export const parseOdyseeUrl = (url: string): OdyseeUrl | undefined => {
  const page = odysee.pages.readUrl(url)
  const rawName = page?.rawValues?.name

  // A name with a malformed escape names no channel.
  if (!page || !isString(rawName) || !decodePathSegment(rawName)) {
    return
  }

  return { kind: 'channel', name: page.values.name, claimId: page.values.claimId }
}

// The url that names the channel with its claim ID: the page's own, or its canonical link. A name
// no channel holds answers 200 with the site's front page as its canonical.
const getChannelUrl = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const parsed = parseOdyseeUrl(url)

  if (!parsed) {
    return
  }

  if (parsed.claimId) {
    return url
  }

  const canonicalLink = findElement(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['canonical'])
  })
  const canonicalUrl = readLinkAttribute(canonicalLink, 'href', readLink)
  const canonical = parseOdyseeUrl(canonicalUrl ?? '')

  if (!canonical?.claimId || !isAnyOf(canonical.name, parsed.name)) {
    return
  }

  return canonicalUrl
}

export const odyseeHandler: PlatformHandler = {
  // The feed answers "Invalid URL" for a channel without its claim ID.
  match: (url, context = {}) => {
    return getChannelUrl(url, context.content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const channelUrl = getChannelUrl(url, context.content, getReadLink(url, context))
    const page = odysee.pages.readUrl(channelUrl ?? '')

    if (!page) {
      return []
    }

    return [
      feeds.getFeedEntry('videos', {
        values: { name: page.values.name, claimId: page.values.claimId },
        rawValues: page.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
