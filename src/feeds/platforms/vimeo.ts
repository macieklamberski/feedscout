import { vimeo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { digitsRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, group, likes.
// Handler needed for: album, videos.

const feeds = withHintLabels(vimeo.feeds)

// Album/showcase: vimeo.com/album/{id} or vimeo.com/showcase/{id}. Only /album/{id}/rss
// returns RSS; /showcase/{id}/rss returns 404. /album/{id} 301-redirects to
// /showcase/{id} in the browser, so users will most often paste the showcase URL.
const readVimeoPage = (url: string) => {
  const page = vimeo.pages.readUrl(url)

  if (page?.key === 'album' && !digitsRegex.test(page.values.albumId)) {
    return
  }

  return page
}

export const vimeoHandler: PlatformHandler = {
  match: (url) => {
    return readVimeoPage(url) !== undefined
  },

  resolve: (url) => {
    const page = readVimeoPage(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'channel' || page.key === 'group' || page.key === 'album') {
      return [feeds.getFeedEntry(page.key, { values, rawValues })]
    }

    if (page.key === 'likes') {
      return [
        feeds.getFeedEntry('likes', { values, rawValues }),
        feeds.getFeedEntry('videos', { values, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('videos', { values, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
