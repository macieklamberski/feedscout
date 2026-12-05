import { flickr } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: faves, group-discuss, group-geo, group-pool, photos.
// Handler needed for: forum, group-photos, recent, recent-geo, tag.

export type FlickrUrl =
  | { kind: 'tag'; tag: string }
  | { kind: 'photostream'; userId: string }
  | { kind: 'favorites'; userId: string }
  | { kind: 'albums'; userId: string }
  | { kind: 'galleries'; userId: string }
  | { kind: 'album'; userId: string; set: string }
  | { kind: 'userTag'; userId: string; tag: string }
  | { kind: 'subpage'; userId: string }
  | { kind: 'group'; group: string; section?: string }
  | { kind: 'forum' }

const feeds = withHintLabels(flickr.feeds)

// The feeds take only the NSID, such as 12345678@N00, and answer 404 for the path alias the
// account picked, so the table builds no feed for an alias.
const isNsid = (userId: string): boolean => {
  return feeds.getFeedUrl('photos', { values: { id: userId } }) !== undefined
}

export const parseFlickrUrl = (url: string): FlickrUrl | undefined => {
  const page = flickr.pages.readUrl(url)

  if (!page) {
    return
  }

  switch (page.key) {
    case 'forum':
      return { kind: 'forum' }
    case 'tag':
      return { kind: 'tag', tag: page.values.tags }
    case 'tags':
      return
    case 'photostream':
    case 'favorites':
    case 'albums':
    case 'galleries':
    case 'subpage':
      return { kind: page.key, userId: page.values.userId }
    case 'album':
      return { kind: 'album', userId: page.values.userId, set: page.values.set }
    case 'userTag':
      return { kind: 'userTag', userId: page.values.userId, tag: page.values.tags }
    case 'group-pool':
      return { kind: 'group', group: page.values.id, section: 'pool' }
    case 'group-discuss':
      return { kind: 'group', group: page.values.id, section: 'discuss' }
    case 'group':
      return { kind: 'group', group: page.values.id }
  }
}

export const flickrHandler: PlatformHandler = {
  match: (url) => {
    const parsed = parseFlickrUrl(url)

    if (!parsed) {
      return false
    }

    if ('userId' in parsed) {
      return isNsid(parsed.userId)
    }

    return true
  },

  resolve: (url) => {
    const parsed = parseFlickrUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = flickr.pages.readUrl(url)?.rawValues

    // The forum and the uploads from everyone, with or without a location, need no value from the
    // page, so every page builds them after its own feeds. Each feed comes in Atom and then in RSS.
    if (parsed.kind === 'forum') {
      return [
        feeds.getFeedEntry('forum', { format: 'atom' }),
        feeds.getFeedEntry('forum', { format: 'rss' }),
        feeds.getFeedEntry('recent', { format: 'atom' }),
        feeds.getFeedEntry('recent', { format: 'rss' }),
        feeds.getFeedEntry('recent-geo', { format: 'atom' }),
        feeds.getFeedEntry('recent-geo', { format: 'rss' }),
      ]
    }

    // Tag page: /photos/tags/{tag}
    if (parsed.kind === 'tag') {
      const values = { tags: parsed.tag }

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

    // Group pool or discussion: /groups/{nsid}, /groups/{nsid}/pool, /groups/{nsid}/discuss
    if (parsed.kind === 'group') {
      const params = { id: parsed.group }

      if (parsed.section === 'discuss') {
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

      if (parsed.section === 'pool') {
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

    if (!isNsid(parsed.userId)) {
      return []
    }

    const params = { id: parsed.userId }

    if (parsed.kind === 'album') {
      return [
        feeds.getFeedEntry('photoset', { values: { ...params, set: parsed.set }, format: 'atom' }),
        feeds.getFeedEntry('photoset', { values: { ...params, set: parsed.set }, format: 'rss' }),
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

    if (parsed.kind === 'userTag') {
      const values = { ...params, tags: parsed.tag }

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

    if (parsed.kind === 'favorites') {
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
