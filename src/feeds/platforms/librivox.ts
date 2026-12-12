import { isHostOf } from 'trousse'
import { librivox } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: audiobook.
// Handler needed for: latest.

const hosts = librivox.hosts.exact

const feeds = withHintLabels(librivox.feeds)

export type LibrivoxPage = { audiobookId: string }

const getLibrivoxPage = (url: string, content: string | undefined): LibrivoxPage | undefined => {
  if (librivox.pages.readUrl(url)?.key !== 'audiobook') {
    return
  }

  // An audiobook page links its feed by numeric id, which the slug does not carry.
  const feedLink = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      librivox.feeds.readUrl(element.attribs.href ?? '')?.key === 'audiobook'
    )
  })
  const feed = librivox.feeds.readUrl(feedLink?.attribs.href ?? '')

  if (feed?.key !== 'audiobook') {
    return
  }

  return { audiobookId: feed.values.audiobookId }
}

export const librivoxHandler: PlatformHandler = {
  match: (url) => {
    return isHostOf(url, hosts)
  },

  resolve: (url, { content } = {}) => {
    const page = getLibrivoxPage(url, content)

    if (!page) {
      return [feeds.getFeedEntry('latest')]
    }

    return [
      feeds.getFeedEntry('audiobook', { values: { audiobookId: page.audiobookId } }),
      feeds.getFeedEntry('latest'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
