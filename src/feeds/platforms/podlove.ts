import type { ResolveUrlFn } from '../../common/types.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint, createReadLink, findElements, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type PodlovePage = { kind: 'podcast'; feedUrls: Array<string> }

const pluginPath = '/podlove-podcasting-plugin-for-wordpress/'
const feedTitlePrefix = 'Podcast Feed: '

// The plugin enqueues its frontend stylesheet on every page and prints an alternate link titled
// "Podcast Feed: {podcast} ({feed})" for each discoverable feed. The owner sets every feed's slug.
export const getPodlovePage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): PodlovePage | undefined => {
  if (!content?.includes(pluginPath)) {
    return
  }

  const readLink = createReadLink(url, resolveUrlFn)
  const links = findElements(content, (element) => {
    return (
      element.name === 'link' &&
      element.attribs.rel === 'alternate' &&
      readLinkAttribute(element, 'href', readLink) !== undefined &&
      (element.attribs.title ?? '').startsWith(feedTitlePrefix)
    )
  })
  const feedUrls: Array<string> = []

  for (const link of links) {
    const feedUrl = readLinkAttribute(link, 'href', readLink)

    if (feedUrl) {
      feedUrls.push(feedUrl)
    }
  }

  if (feedUrls.length === 0) {
    return
  }

  return { kind: 'podcast', feedUrls }
}

export const podloveHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return getPodlovePage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getPodlovePage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return page.feedUrls.map((uri) => {
      return { uri, hint: composeHint('podlove:podcast') }
    })
  },
}
