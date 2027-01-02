import { getOrigin, parseResolvedUrl } from 'trousse'
import { writefreely } from 'urlatlas'
import { type PlatformFeedOptions, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import {
  findDescendant,
  findElement,
  hasMetaContent,
  readLinkAttribute,
} from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog, tag.
// Handler needed for: reader.

export type WritefreelyPage = Pick<PlatformFeedOptions, 'values' | 'rawValues'>

const feeds = withHintLabels(writefreely.feeds)

// A blog title links the blog's root, which on a single-user instance is the instance root.
const readBlogLink = (content: string | undefined, readLink: ReadLinkFn) => {
  const title = findElement(content, (element) => element.attribs.id === 'blog-title')

  if (!title) {
    return
  }

  const anchor = findDescendant(title, (element) => element.name === 'a')
  const link = parseResolvedUrl(readLinkAttribute(anchor, 'href', readLink))

  if (!link || link.origin !== getOrigin(readLink('/'))) {
    return
  }

  const page = writefreely.pages.readUrl(link.href, { isAnyHost: true })

  if (page?.key === 'home' || page?.row.variant === 'root') {
    return page
  }
}

export const isWritefreelyHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  if (hasMetaContent(content, 'generator', 'WriteFreely')) {
    return true
  }

  if (hasRowText(content, readLink, writefreely.pages, 'stylesheet')) {
    const stylesheet = findElement(content, (element) => {
      const href = readLinkAttribute(element, 'href', readLink)

      return writefreely.pages.readUrl(href ?? '', { isAnyHost: true })?.key === 'stylesheet'
    })

    if (stylesheet) {
      return true
    }
  }

  // A Write.as blog on its own domain runs the same routes under the `Write.as` generator.
  return hasMetaContent(content, 'generator', 'Write.as')
}

const getWritefreelyPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): WritefreelyPage | undefined => {
  const page = writefreely.pages.readUrl(url, { isAnyHost: true })
  const blogLink = readBlogLink(content, readLink)

  // The root of a single-user instance is its blog, and a multi-user root redirects to /signup or
  // /read, so only a blog title linking the root names a blog there.
  if (!page || (page.key === 'home' && blogLink?.key !== 'home')) {
    return
  }

  const blogPage = blogLink ?? page
  const isBlog = blogPage?.key === 'blog' || blogPage?.key === 'tag'
  const isTag = page.key === 'tag'

  return {
    values: {
      blog: isBlog ? blogPage.values.blog : undefined,
      tag: isTag ? page.values.tag : undefined,
    },
    rawValues: {
      blog: isBlog ? blogPage.rawValues?.blog : undefined,
      tag: isTag ? page.rawValues?.tag : undefined,
    },
  }
}

export const writefreelyHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isWritefreelyHtml }, getReadLink(url, context))) {
      return false
    }

    return getWritefreelyPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getWritefreelyPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values = {}, rawValues } = page

    // The instance reader holds every blog of a multi-user instance.
    if (values.blog && values.tag) {
      return [
        pageFeeds.getFeedEntry('tag', { values, rawValues }),
        pageFeeds.getFeedEntry('blog', { values, rawValues }),
        pageFeeds.getFeedEntry('reader'),
      ]
    }

    if (values.blog) {
      return [
        pageFeeds.getFeedEntry('blog', { values, rawValues }),
        pageFeeds.getFeedEntry('reader'),
      ]
    }

    if (values.tag) {
      return [
        pageFeeds.getFeedEntry('tag', { values, rawValues }),
        pageFeeds.getFeedEntry('blog', { values, rawValues }),
      ]
    }

    return [pageFeeds.getFeedEntry('blog', { values, rawValues })]
  },
}
