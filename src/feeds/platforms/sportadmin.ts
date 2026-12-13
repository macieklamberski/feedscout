import { execOn, parseUrl } from 'trousse'
import { sportadmin } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: news.
// Handler needed for: team.

export type SportadminPage = { kind: 'club' } | { kind: 'team'; sectionId: string }

// The next game widget, which the classic template prints on the club home page alone.
const nextGameRegex = /wNextGame\.asp\?SID=(\d+)/i

const feeds = withHintLabels(sportadmin.feeds)

const readLayoutSectionId = (
  href: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  if (!href) {
    return
  }

  const page = sportadmin.pages.readUrl(repairAndResolveUrl(href, url, resolveUrlFn) ?? '')

  if (page?.key !== 'layout') {
    return
  }

  return page.values.sectionId
}

// The link to the other layout, "Gå till Webbversion" or its app counterpart.
const findLayoutSectionId = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      readLayoutSectionId(element.attribs.href, url, resolveUrlFn) !== undefined
    )
  })

  return readLayoutSectionId(link?.attribs.href, url, resolveUrlFn)
}

// The new template answers an unknown section with the club home page, whose canonical is the
// root, and its feed then serves the club news items.
const getUrlSectionId = (url: string, content: string | undefined): string | undefined => {
  const page = sportadmin.pages.readUrl(url)
  const canonical = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'canonical'
  })?.attribs.href

  if (!canonical || (page?.key !== 'section' && page?.key !== 'layout')) {
    return
  }

  if (parseUrl(canonical, url)?.pathname === '/') {
    return
  }

  return page.values.sectionId
}

export const getSportadminPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): SportadminPage | undefined => {
  if (!sportadmin.pages.readUrl(url)) {
    return
  }

  // On the classic template a team url redirects to `/start/?ID={page}`, so the layout link names
  // the team. The new template prints no layout link and keeps `/?SID={id}` in the url.
  const sectionId = findLayoutSectionId(url, content, resolveUrlFn) ?? getUrlSectionId(url, content)

  // On the club home page the layout link names the root section, whose feed serves the club
  // news items.
  if (!sectionId || sectionId === execOn(nextGameRegex, content)?.[1]) {
    return { kind: 'club' }
  }

  return { kind: 'team', sectionId }
}

export const sportadminHandler: PlatformHandler = {
  match: (url, content, _headers, resolveUrlFn) => {
    return getSportadminPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getSportadminPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.kind === 'team') {
      return [
        pageFeeds.getFeedEntry('team', { values: { sectionId: page.sectionId } }),
        pageFeeds.getFeedEntry('news'),
      ]
    }

    return [pageFeeds.getFeedEntry('news')]
  },

  getFeedHint: feeds.getFeedHint,
}
