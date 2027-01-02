import { anyWordMatchesAnyOf, execOn, parseResolvedUrl } from 'trousse'
import { sportadmin } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: news.
// Handler needed for: team.

export type SportadminPage = { kind: 'club' } | { kind: 'team'; sectionId: string }

// The next game widget, which the classic template prints on the club home page alone.
const nextGameRegex = /wNextGame\.asp\?SID=(\d+)/i

const feeds = withHintLabels(sportadmin.feeds)

const readLayoutSectionId = (href: string | undefined): string | undefined => {
  if (!href) {
    return
  }

  const page = sportadmin.pages.readUrl(href)

  if (page?.key !== 'layout') {
    return
  }

  return page.values.sectionId
}

// The link to the other layout, "Gå till Webbversion" or its app counterpart.
const findLayoutSectionId = (
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      readLayoutSectionId(readLinkAttribute(element, 'href', readLink)) !== undefined
    )
  })

  return readLayoutSectionId(readLinkAttribute(link, 'href', readLink))
}

// The new template answers an unknown section with the club home page, whose canonical is the
// root, and its feed then serves the club news items.
const getUrlSectionId = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const page = sportadmin.pages.readUrl(url)
  const canonicalLink = findElement(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['canonical'])
  })
  const canonical = readLinkAttribute(canonicalLink, 'href', readLink)

  if (!canonical || (page?.key !== 'section' && page?.key !== 'layout')) {
    return
  }

  if (parseResolvedUrl(canonical)?.pathname === '/') {
    return
  }

  return page.values.sectionId
}

export const getSportadminPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): SportadminPage | undefined => {
  if (!sportadmin.pages.readUrl(url)) {
    return
  }

  // On the classic template a team url redirects to `/start/?ID={page}`, so the layout link names
  // the team. The new template prints no layout link and keeps `/?SID={id}` in the url.
  const sectionId =
    findLayoutSectionId(content, readLink) ?? getUrlSectionId(url, content, readLink)

  // On the club home page the layout link names the root section, whose feed serves the club
  // news items.
  if (!sectionId || sectionId === execOn(nextGameRegex, content)?.[1]) {
    return { kind: 'club' }
  }

  return { kind: 'team', sectionId }
}

export const sportadminHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content } = context

    return getSportadminPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getSportadminPage(url, content, getReadLink(url, context))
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
