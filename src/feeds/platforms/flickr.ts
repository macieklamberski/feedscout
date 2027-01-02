import { anyWordMatchesAnyOf, isAnyOf } from 'trousse'
import { flickr, isFlickrNsid } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: faves, group-discuss, group-pool, photos.
// Handler needed for: forum, group-geo, group-photos, recent, recent-geo, tag.

// The page data names other members too, so an NSID counts only beside the alias in the page url.
const memberRegex = /"pathAlias":"([^"]+)","id":"(\d+@N\d+)"/g

const feeds = withHintLabels(flickr.feeds)

const readFeedNsid = (feedUrl: string | undefined): string | undefined => {
  const feed = flickr.feeds.readUrl(feedUrl ?? '')

  if (!feed || !('id' in feed.values)) {
    return
  }

  return feed.values.id
}

// The data of a group page and an album page pairs no alias with an NSID, so it comes from the feed
// the page links.
const getLinkedNsid = (content: string | undefined, readLink: ReadLinkFn): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate']) &&
      readFeedNsid(readLinkAttribute(element, 'href', readLink)) !== undefined
    )
  })

  return readFeedNsid(readLinkAttribute(link, 'href', readLink))
}

const getMemberNsid = (
  userId: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  if (isFlickrNsid(userId)) {
    return userId
  }

  for (const [, alias, nsid] of content?.matchAll(memberRegex) ?? []) {
    if (isAnyOf(userId, alias)) {
      return nsid
    }
  }

  return getLinkedNsid(content, readLink)
}

const getGroupNsid = (
  id: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  if (isFlickrNsid(id)) {
    return id
  }

  return getLinkedNsid(content, readLink)
}

export const flickrHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content } = context
    const page = flickr.pages.readUrl(url)

    // The bare tag index lists tags and has no feed of its own.
    if (!page || page.key === 'tags') {
      return false
    }

    // The feeds take only the NSID, such as 12345678@N00, and answer 404 for the path alias an
    // account or a group picked.
    if ('userId' in page.values) {
      return getMemberNsid(page.values.userId, content, getReadLink(url, context)) !== undefined
    }

    if ('id' in page.values) {
      return getGroupNsid(page.values.id, content, getReadLink(url, context)) !== undefined
    }

    return true
  },

  resolve: (url, context = {}) => {
    const { content } = context
    const page = flickr.pages.readUrl(url)

    if (!page || page.key === 'tags') {
      return []
    }

    const { rawValues } = page

    // The forum and the uploads from everyone, with or without a location, need no value from the
    // page, so every page builds them after its own feeds. Each feed comes in Atom and then in RSS.
    if (page.key === 'forum') {
      return [
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    // Tag page: /photos/tags/{tag}.
    if (page.key === 'tag') {
      const values = { tags: page.values.tags }

      return [
        feeds.getFeedEntry('tag', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('tag', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    const readLink = getReadLink(url, context)
    const id =
      'id' in page.values
        ? getGroupNsid(page.values.id, content, readLink)
        : getMemberNsid(page.values.userId, content, readLink)

    if (!id) {
      return []
    }

    const params = { id }

    // Group pool or discussion: /groups/{nsid}, /groups/{nsid}/pool, /groups/{nsid}/discuss.
    if (page.key === 'group-discuss') {
      return [
        feeds.getFeedEntry('group-discuss', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-discuss', { values: params, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    if (page.key === 'group-pool') {
      return [
        feeds.getFeedEntry('group-pool', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-pool', { values: params, format: 'rss' }),
        feeds.getFeedEntry('group-photos', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-photos', { values: params, format: 'rss' }),
        feeds.getFeedEntry('group-geo', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-geo', { values: params, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    if (page.key === 'group') {
      return [
        feeds.getFeedEntry('group-pool', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-pool', { values: params, format: 'rss' }),
        feeds.getFeedEntry('group-photos', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-photos', { values: params, format: 'rss' }),
        feeds.getFeedEntry('group-discuss', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-discuss', { values: params, format: 'rss' }),
        feeds.getFeedEntry('group-geo', { values: params, format: 'atom' }),
        feeds.getFeedEntry('group-geo', { values: params, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    if (page.key === 'album') {
      return [
        feeds.getFeedEntry('photoset', {
          values: { ...params, set: page.values.set },
          format: 'atom',
        }),
        feeds.getFeedEntry('photoset', {
          values: { ...params, set: page.values.set },
          format: 'rss',
        }),
        feeds.getFeedEntry('photos', { values: params, format: 'atom' }),
        feeds.getFeedEntry('photos', { values: params, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    if (page.key === 'userTag') {
      const values = { ...params, tags: page.values.tags }

      return [
        feeds.getFeedEntry('photos-tag', { values, rawValues, format: 'atom' }),
        feeds.getFeedEntry('photos-tag', { values, rawValues, format: 'rss' }),
        feeds.getFeedEntry('photos', { values: params, format: 'atom' }),
        feeds.getFeedEntry('photos', { values: params, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    if (page.key === 'favorites') {
      return [
        feeds.getFeedEntry('faves', { values: params, format: 'atom' }),
        feeds.getFeedEntry('faves', { values: params, format: 'rss' }),
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    return [
      feeds.getFeedEntry('photos', { values: params, format: 'atom' }),
      feeds.getFeedEntry('photos', { values: params, format: 'rss' }),
      feeds.getFeedEntry('forum', { format: 'atom' }),
      feeds.getFeedEntry('forum', { format: 'rss' }),
      feeds.getFeedEntry('recent', { format: 'atom' }),
      feeds.getFeedEntry('recent', { format: 'rss' }),
      feeds.getFeedEntry('recent-geo', { format: 'atom' }),
      feeds.getFeedEntry('recent-geo', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
