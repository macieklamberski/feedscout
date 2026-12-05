import { newswire } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: newsroom.
// Handler needed for: audio, beat, events, images, news, press-releases, social, videos.

const feeds = withHintLabels(newswire.feeds)

export const newswireHandler: PlatformHandler = {
  match: (url) => {
    return newswire.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = newswire.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // The newsroom and its content type feeds need no value from the page, so every page builds
    // them after its own feeds. A made-up beat redirects to the newsroom's /browse page, which
    // validation drops.
    if (page.key === 'beat') {
      return [
        pageFeeds.getFeedEntry('beat', {
          values: page.values,
          rawValues: page.rawValues,
        }),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'news') {
      return [
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'pr') {
      return [
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'social') {
      return [
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'image') {
      return [
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'video') {
      return [
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'audio') {
      return [
        pageFeeds.getFeedEntry('audio'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('events'),
      ]
    }

    if (page.key === 'event') {
      return [
        pageFeeds.getFeedEntry('events'),
        pageFeeds.getFeedEntry('newsroom'),
        pageFeeds.getFeedEntry('news'),
        pageFeeds.getFeedEntry('press-releases'),
        pageFeeds.getFeedEntry('social'),
        pageFeeds.getFeedEntry('images'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('audio'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('newsroom'),
      pageFeeds.getFeedEntry('news'),
      pageFeeds.getFeedEntry('press-releases'),
      pageFeeds.getFeedEntry('social'),
      pageFeeds.getFeedEntry('images'),
      pageFeeds.getFeedEntry('videos'),
      pageFeeds.getFeedEntry('audio'),
      pageFeeds.getFeedEntry('events'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
