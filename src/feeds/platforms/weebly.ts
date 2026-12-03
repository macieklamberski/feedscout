import { isHostOf, parseUrl } from 'trousse'
import { weebly } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElements } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type WeeblyUrl = { kind: 'home' } | { kind: 'blog'; page?: string }
export type WeeblyPage = { kind: 'home'; pages: Array<string> } | { kind: 'blog'; page?: string }

const feeds = withHintLabels(weebly.feeds)

export const parseWeeblyUrl = (url: string): WeeblyUrl | undefined => {
  const page = weebly.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'home') {
    return { kind: 'home' }
  }

  // A blog sits under its page slug, such as /articles/feed, or under a numeric blog id, such as
  // /1/feed. A page address ends in `.html`, which redirects to the bare slug the blog feed sits
  // under.
  if (page.values.page) {
    return { kind: 'blog', page: page.values.page }
  }

  return { kind: 'blog' }
}

export const getWeeblyPage = (url: string, content: string | undefined): WeeblyPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const parsed = parseWeeblyUrl(url)

  if (parsed?.kind !== 'home') {
    return parsed
  }

  // A site can run a blog on any of its pages, and the home page links every page, so each page
  // it links is a blog candidate beside the default /blog. Validation drops the pages that are
  // not blogs.
  const pages = new Set(['blog'])
  const anchors = content ? findElements(content, (element) => element.name === 'a') : []

  // A page link is one segment with an optional .html, as `/newsletter.html` or `/newsletter`.
  for (const anchor of anchors) {
    const target = parseUrl(anchor.attribs.href, url)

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
    return parseWeeblyUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getWeeblyPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const slugs = page.kind === 'home' ? page.pages : [page.page ?? 'blog']
    const rawValues = weebly.pages.readUrl(url)?.rawValues

    return slugs.map((slug) =>
      pageFeeds.getFeedEntry('blog', { values: { page: slug }, rawValues }),
    )
  },

  getFeedHint: feeds.getFeedHint,
}
