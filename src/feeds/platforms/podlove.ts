import { anyWordMatchesAnyOf } from 'trousse'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  composeHint,
  findElements,
  getReadLink,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'
import { withDeclaredFeeds } from '../links.js'

// Discoverability: Discoverable without handler.

export type PodlovePage = { kind: 'podcast'; feedUrls: Array<string> }

const pluginPath = '/podlove-podcasting-plugin-for-wordpress/'
const feedTitlePrefix = 'Podcast Feed: '

// The plugin enqueues its frontend stylesheet on every page and prints an alternate link titled
// "Podcast Feed: {podcast} ({feed})" for each discoverable feed. The owner sets every feed's slug.
export const getPodlovePage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): PodlovePage | undefined => {
  if (!content?.includes(pluginPath)) {
    return
  }

  const links = findElements(content, (element) => {
    return (
      element.name === 'link' &&
      anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate']) &&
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
  match: (url, context = {}) => {
    const { content } = context

    return getPodlovePage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const readLink = getReadLink(url, context)
    const page = getPodlovePage(url, content, readLink)

    if (!page) {
      return []
    }

    const entries = page.feedUrls.map((uri) => {
      return { uri, hint: composeHint('podlove:podcast') }
    })

    return withDeclaredFeeds(entries, content, readLink)
  },
}
