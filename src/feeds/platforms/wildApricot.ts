import { isPresent } from 'trousse'
import { wildApricot } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils/feeds.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { type Element, findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type WildApricotPage =
  | { kind: 'blog'; feedUrl: string }
  | { kind: 'post'; blogUrl: string }
  | { kind: 'events'; eventsUrl: string }

const eventsModeLinkClasses = ['calendarModeLink', 'listModeLink']

const feeds = withHintLabels(wildApricot.feeds)

const getBlogFeed = (blogUrl: string): DiscoverUriEntry | undefined => {
  const { values, rawValues } = wildApricot.pages.readUrl(blogUrl, { isAnyHost: true }) ?? {}

  return feeds.getFeedEntry('blog', { values, rawValues })
}

// A blog set as the home page has its back link at the site root, so its feed is the site feed,
// still labelled as the blog.
const getRootBlogFeed = (blogUrl: string): DiscoverUriEntry | undefined => {
  const uri = feeds.forSite(blogUrl)?.getFeedUrl('site')

  if (!uri) {
    return
  }

  return { uri, hint: composeHint('wild-apricot:blog') }
}

// Wild Apricot answers every page through its load balancer, on its own hosts and on custom
// domains alike.
export const isWildApricotHeaders = (headers: Headers): boolean => {
  return headers.get('x-lb-server')?.endsWith('.wa.local') ?? false
}

const findLink = (content: string, isWantedId: (id: string) => boolean): Element | undefined => {
  return findElement(content, (element) => {
    return element.name === 'a' && isWantedId(element.attribs.id ?? '')
  })
}

// A post page links its feed as `/page-{id}/RSS`, which answers 404, and names its blog in the
// back link. The events view switcher names the events page in the list and calendar views.
export const getWildApricotPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): WildApricotPage | undefined => {
  if (!content) {
    return
  }

  const blogLink = findLink(content, (id) => id.endsWith('_blogPostView_title_backLink'))

  if (blogLink) {
    const postBlogUrl = readLinkAttribute(blogLink, 'href', readLink)

    if (!postBlogUrl) {
      return
    }

    return { kind: 'post', blogUrl: postBlogUrl }
  }

  const feedLink = findLink(content, (id) => id.endsWith('_blogPostList_rssLink'))

  if (feedLink) {
    const blogFeedUrl = readLinkAttribute(feedLink, 'href', readLink)

    if (!blogFeedUrl) {
      return
    }

    return { kind: 'blog', feedUrl: blogFeedUrl }
  }

  const eventsLink = findElement(content, (element) => {
    return element.name === 'a' && eventsModeLinkClasses.some((name) => hasClass(element, name))
  })

  if (eventsLink) {
    const eventsUrl = readLinkAttribute(eventsLink, 'href', readLink)

    if (!eventsUrl) {
      return
    }

    return { kind: 'events', eventsUrl }
  }
}

export const wildApricotHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { headers: isWildApricotHeaders })) {
      return false
    }

    return getWildApricotPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getWildApricotPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    if (page.kind === 'post') {
      const blogFeed = getBlogFeed(page.blogUrl)

      if (blogFeed) {
        return [blogFeed]
      }

      return [getRootBlogFeed(page.blogUrl)]
    }

    if (page.kind === 'blog') {
      return [{ uri: page.feedUrl, hint: composeHint('wild-apricot:blog') }]
    }

    const { values, rawValues } =
      wildApricot.pages.readUrl(page.eventsUrl, { isAnyHost: true }) ?? {}

    return [feeds.getFeedEntry('events', { values, rawValues })].filter(isPresent)
  },

  getFeedHint: feeds.getFeedHint,
}
