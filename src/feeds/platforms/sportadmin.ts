import { execOn, parseUrl } from 'trousse'
import { sportadmin } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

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
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const readLink = createReadLink(url, resolveUrlFn)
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
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const page = sportadmin.pages.readUrl(url)
  const canonicalLink = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'canonical'
  })
  const canonical = readLinkAttribute(canonicalLink, 'href', createReadLink(url, resolveUrlFn))

  if (!canonical || (page?.key !== 'section' && page?.key !== 'layout')) {
    return
  }

  if (parseUrl(canonical)?.pathname === '/') {
    return
  }

  return page.values.sectionId
}

export const getSportadminPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): SportadminPage | undefined => {
  if (!sportadmin.pages.readUrl(url)) {
    return
  }

  // On the classic template a team url redirects to `/start/?ID={page}`, so the layout link names
  // the team. The new template prints no layout link and keeps `/?SID={id}` in the url.
  const sectionId =
    findLayoutSectionId(url, content, resolveUrlFn) ?? getUrlSectionId(url, content, resolveUrlFn)

  // On the club home page the layout link names the root section, whose feed serves the club
  // news items.
  if (!sectionId || sectionId === execOn(nextGameRegex, content)?.[1]) {
    return { kind: 'club' }
  }

  return { kind: 'team', sectionId }
}

export const sportadminHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return getSportadminPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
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
