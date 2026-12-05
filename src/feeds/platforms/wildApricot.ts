import { isPresent, parseUrl } from 'trousse'
import { wildApricot } from 'urlatlas'
import type { DiscoverUriEntry } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint, findElement, hasClass, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type WildApricotPage =
  | { kind: 'blog'; feedUrl: string }
  | { kind: 'post'; blogUrl: string }
  | { kind: 'events'; eventsUrl: string }

const trailingSlashRegex = /\/$/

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

const getLinkHref = (content: string, isWantedId: (id: string) => boolean): string | undefined => {
  const link = findElement(content, (element) => {
    return element.name === 'a' && isWantedId(element.attribs.id ?? '')
  })

  return link?.attribs.href
}

const getModuleUrl = (href: string, url: string): string | undefined => {
  const moduleUrl = parseUrl(href, url)

  if (!moduleUrl) {
    return
  }

  const { origin, pathname } = moduleUrl

  return `${origin}${pathname.replace(trailingSlashRegex, '')}`
}

// A post page links its feed as `/page-{id}/RSS`, which answers 404, and names its blog in the
// back link. The events view switcher names the events page in the list and calendar views.
export const getWildApricotPage = (
  url: string,
  content: string | undefined,
): WildApricotPage | undefined => {
  if (!content) {
    return
  }

  const blogUrl = getLinkHref(content, (id) => id.endsWith('_blogPostView_title_backLink'))

  if (blogUrl) {
    const postBlogUrl = getModuleUrl(blogUrl, url)

    if (!postBlogUrl) {
      return
    }

    return { kind: 'post', blogUrl: postBlogUrl }
  }

  const feedUrl = getLinkHref(content, (id) => id.endsWith('_blogPostList_rssLink'))

  if (feedUrl) {
    const blogFeedUrl = parseUrl(feedUrl, url)?.href

    if (!blogFeedUrl) {
      return
    }

    return { kind: 'blog', feedUrl: blogFeedUrl }
  }

  const eventsLink = findElement(content, (element) => {
    return element.name === 'a' && eventsModeLinkClasses.some((name) => hasClass(element, name))
  })

  if (eventsLink?.attribs.href) {
    const eventsUrl = getModuleUrl(eventsLink.attribs.href, url)

    if (!eventsUrl) {
      return
    }

    return { kind: 'events', eventsUrl }
  }
}

export const wildApricotHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isWildApricotHeaders }, url)) {
      return false
    }

    return getWildApricotPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getWildApricotPage(url, content)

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
