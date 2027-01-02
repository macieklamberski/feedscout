import { anyWordMatchesAnyOf, getPathSegments, includesAnyOf, isPresent } from 'trousse'
import { ning } from 'urlatlas'
import { withHintLabel, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { type Element, findElements, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: topic.
// Handler needed for: activity, blog, blog-featured, events, forum, forum-featured, groups, groups-featured, members, members-featured, notes, pages, photos, photos-featured, videos, videos-featured.

const ning3AssetRegex = /static\.ning\.com\/(?!socialnetworkmain\/)[^/"'\s]+\/widgets\/lib\//i
const sectionLinkRegex = /href="[^"?]*\?sort=/i

const feeds = withHintLabels(ning.feeds)

// Ning 3 networks send the same `ning_session` cookie and `x-xn-trace-token` header but serve
// none of the classic feeds, and only the classic networks load assets from this path.
export const isNingHtml = (content: string): boolean => {
  return content.includes('static.ning.com/socialnetworkmain/')
}

// A Ning 3 network loads the same assets from a path of its own name, and names its own sections.
// A page that links none of them is left to the HTML method.
export const isNing3Html = (content: string): boolean => {
  return ning3AssetRegex.test(content) && sectionLinkRegex.test(content)
}

// The feeds the page declares go with those of the sections it links, since a caller that stops
// at the first method with a result never reads them otherwise.
const getNing3Uris = (url: string, content: string, readLink: ReadLinkFn): Array<string> => {
  const pageFeeds = feeds.forSite(url)
  const readHref = (link: Element) => readLinkAttribute(link, 'href', readLink)
  const declaredUris = findElements(content, (element) => {
    return (
      anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate']) &&
      includesAnyOf(element.attribs.type, ['rss', 'atom'])
    )
  }).map(readHref)
  const sectionUris = findElements(content, (element) => {
    return element.name === 'a' && includesAnyOf(readHref(element), '?sort=')
  }).map((link) => {
    const section = getPathSegments(readHref(link) ?? '')

    return pageFeeds?.getFeedUrl('section', { values: { section } })
  })

  return [...new Set([...declaredUris, ...sectionUris])].filter(isPresent)
}

export const ningHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: (html) => isNingHtml(html) || isNing3Html(html) })) {
      return false
    }

    return ning.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    if (content && isNing3Html(content)) {
      return getNing3Uris(url, content, getReadLink(url, context)).map((uri) => {
        return { uri, hint: withHintLabel(ning.feeds.getFeedHint(uri, { isAnyHost: true })) }
      })
    }

    const page = ning.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // The featured posts and topics and the member, photo, video, event, group, page and notes
    // lists need no value from the page, so every page builds them after its own feeds.
    if (page.key === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', { values, rawValues }),
        pageFeeds.getFeedEntry('forum-group', { values, rawValues }),
        pageFeeds.getFeedEntry('activity'),
        pageFeeds.getFeedEntry('blog'),
        pageFeeds.getFeedEntry('blog-featured'),
        pageFeeds.getFeedEntry('forum'),
        pageFeeds.getFeedEntry('forum-featured'),
        pageFeeds.getFeedEntry('members'),
        pageFeeds.getFeedEntry('members-featured'),
        pageFeeds.getFeedEntry('photos'),
        pageFeeds.getFeedEntry('photos-featured'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('videos-featured'),
        pageFeeds.getFeedEntry('events'),
        pageFeeds.getFeedEntry('groups'),
        pageFeeds.getFeedEntry('groups-featured'),
        pageFeeds.getFeedEntry('pages'),
        pageFeeds.getFeedEntry('notes'),
      ].filter(isPresent)
    }

    if (page.key === 'group') {
      return [
        pageFeeds.getFeedEntry('forum-group', { values, rawValues }),
        pageFeeds.getFeedEntry('activity'),
        pageFeeds.getFeedEntry('blog'),
        pageFeeds.getFeedEntry('blog-featured'),
        pageFeeds.getFeedEntry('forum'),
        pageFeeds.getFeedEntry('forum-featured'),
        pageFeeds.getFeedEntry('members'),
        pageFeeds.getFeedEntry('members-featured'),
        pageFeeds.getFeedEntry('photos'),
        pageFeeds.getFeedEntry('photos-featured'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('videos-featured'),
        pageFeeds.getFeedEntry('events'),
        pageFeeds.getFeedEntry('groups'),
        pageFeeds.getFeedEntry('groups-featured'),
        pageFeeds.getFeedEntry('pages'),
        pageFeeds.getFeedEntry('notes'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('activity'),
      pageFeeds.getFeedEntry('blog'),
      pageFeeds.getFeedEntry('blog-featured'),
      pageFeeds.getFeedEntry('forum'),
      pageFeeds.getFeedEntry('forum-featured'),
      pageFeeds.getFeedEntry('members'),
      pageFeeds.getFeedEntry('members-featured'),
      pageFeeds.getFeedEntry('photos'),
      pageFeeds.getFeedEntry('photos-featured'),
      pageFeeds.getFeedEntry('videos'),
      pageFeeds.getFeedEntry('videos-featured'),
      pageFeeds.getFeedEntry('events'),
      pageFeeds.getFeedEntry('groups'),
      pageFeeds.getFeedEntry('groups-featured'),
      pageFeeds.getFeedEntry('pages'),
      pageFeeds.getFeedEntry('notes'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
