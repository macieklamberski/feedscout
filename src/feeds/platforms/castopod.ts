import { stripWww } from 'trousse'
import { castopod } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type CastopodPage = { scheme: string; host: string; base?: Array<string>; handle: string }

const feeds = withHintLabels(castopod.feeds)

const readColorsLink = (
  href: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
) => {
  const linkUrl = href && repairAndResolveUrl(href, url, resolveUrlFn)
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
  resolveUrlFn?: DiscoverResolveUrlFn,
): CastopodPage | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readColorsLink(element.attribs.href, url, resolveUrlFn) !== undefined
    )
  })
  const colors = readColorsLink(link?.attribs.href, url, resolveUrlFn)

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
  match: (url, content, _headers, resolveUrlFn) => {
    return getCastopodPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getCastopodPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    const rawValues = castopod.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [feeds.getFeedEntry('podcast', { values: page, rawValues })]
  },
}
