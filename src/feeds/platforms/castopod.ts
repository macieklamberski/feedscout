import { stripWww } from 'trousse'
import { castopod } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasRowText } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type CastopodPage = { scheme: string; host: string; base?: Array<string>; handle: string }

const feeds = withHintLabels(castopod.feeds)

const readColorsLink = (linkUrl: string | undefined) => {
  const link = linkUrl ? castopod.pages.readUrl(linkUrl, { isAnyHost: true }) : undefined

  if (link?.key !== 'colors') {
    return
  }

  return link.values
}

// Core prints the theme colors stylesheet in every page head, at the install's root. Every page
// under `/@{handle}` belongs to that podcast, and a remote actor's `@user@domain` has no feed here.
const getCastopodPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): CastopodPage | undefined => {
  if (!hasRowText(content, readLink, castopod.pages, 'colors')) {
    return
  }

  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readColorsLink(readLinkAttribute(element, 'href', readLink)) !== undefined
    )
  })
  const colors = readColorsLink(readLinkAttribute(link, 'href', readLink))

  if (!colors) {
    return
  }

  const page = castopod.pages.readUrl(url, { isAnyHost: true, base: colors.base ?? [] })

  if (page?.key !== 'podcast' || stripWww(page.values.host) !== stripWww(colors.host)) {
    return
  }

  return page.values
}

export const castopodHandler: PlatformHandler = {
  match: (url, { content, ...context } = {}) => {
    return getCastopodPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = getCastopodPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const rawValues = castopod.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [feeds.getFeedEntry('podcast', { values: page, rawValues })]
  },
}
