import { isHostOf, parseResolvedUrl } from 'trousse'
import { weebly } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElements, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type WeeblyPage = { kind: 'home'; pages: Array<string> } | { kind: 'blog'; page?: string }

const feeds = withHintLabels(weebly.feeds)

export const getWeeblyPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): WeeblyPage | undefined => {
  const parsedUrl = parseResolvedUrl(readLink('/'))

  if (!parsedUrl) {
    return
  }

  const urlPage = weebly.pages.readUrl(url)

  if (!urlPage) {
    return
  }

  // A blog sits under its page slug, such as /articles/feed, or under a numeric blog id, such as
  // /1/feed. A page address ends in `.html`, which redirects to the bare slug the blog feed sits
  // under.
  if (urlPage.key !== 'home') {
    return { kind: 'blog', page: urlPage.values.page }
  }

  // A site can run a blog on any of its pages, and the home page links every page, so each page
  // it links is a blog candidate beside the default /blog. Validation drops the pages that are
  // not blogs.
  const pages = new Set<string>()
  const anchors = content ? findElements(content, (element) => element.name === 'a') : []

  // A page link is one segment with an optional .html, as `/newsletter.html` or `/newsletter`.
  for (const anchor of anchors) {
    const target = parseResolvedUrl(readLinkAttribute(anchor, 'href', readLink))

    if (!target || !isHostOf(target, parsedUrl.hostname)) {
      continue
    }

    const page = weebly.pages.readUrl(target.href)

    if (page?.key === 'page') {
      pages.add(page.values.page)
    }
  }

  return { kind: 'home', pages: [...pages] }
}

export const weeblyHandler: PlatformHandler = {
  match: (url) => {
    return weebly.pages.readUrl(url) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getWeeblyPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // A blog with no page slug is the default /blog.
    const slugs = page.kind === 'home' ? [undefined, ...page.pages] : [page.page]
    const rawValues = weebly.pages.readUrl(url)?.rawValues

    return slugs.map((slug) =>
      pageFeeds.getFeedEntry('blog', { values: { page: slug }, rawValues }),
    )
  },

  getFeedHint: feeds.getFeedHint,
}
