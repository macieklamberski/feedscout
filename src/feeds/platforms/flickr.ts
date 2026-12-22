import { flickr, isFlickrNsid } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: faves, group-discuss, group-pool, photos.
// Handler needed for: forum, group-geo, group-photos, recent, recent-geo, tag.

const feeds = withHintLabels(flickr.feeds)

export const flickrHandler: PlatformHandler = {
  match: (url) => {
    const page = flickr.pages.readUrl(url)

    // The bare tag index lists tags and has no feed of its own.
    if (!page || page.key === 'tags') {
      return false
    }

    // The feeds take only the NSID, such as 12345678@N00, and answer 404 for the path alias an
    // account or a group picked.
    if ('userId' in page.values) {
      return isFlickrNsid(page.values.userId)
    }

    if ('id' in page.values) {
      return isFlickrNsid(page.values.id)
    }

    return true
  },

  resolve: (url) => {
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

    // Tag page: /photos/tags/{tag}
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

    if ('id' in page.values && !isFlickrNsid(page.values.id)) {
      return []
    }

    // Group pool or discussion: /groups/{nsid}, /groups/{nsid}/pool, /groups/{nsid}/discuss
    if (page.key === 'group-discuss') {
      const params = { id: page.values.id }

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
      const params = { id: page.values.id }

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
      const params = { id: page.values.id }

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

    if (!isFlickrNsid(page.values.userId)) {
      return []
    }

    const params = { id: page.values.userId }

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
