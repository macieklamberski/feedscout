import { isLooseMatch } from 'trousse'
import { prlog } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type PrlogUrl = { kind: 'pressroom'; pressroomId: string }
export type PrlogPage = PrlogUrl

const feeds = withHintLabels(prlog.feeds)

export const parsePrlogUrl = (url: string): PrlogUrl | undefined => {
  const page = prlog.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'pressroom', pressroomId: page.values.pressroomId }
}

// The pressroom id answers in any case, and the page's feed alternate spells it as registered,
// so `/door_renew/` links `/Door_Renew/latest.xml`.
export const getPrlogPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): PrlogPage | undefined => {
  const parsed = parsePrlogUrl(url)

  if (!parsed) {
    return
  }

  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      element.attribs.rel === 'alternate' &&
      element.attribs.type === 'application/rss+xml'
    )
  })
  const linkUrl = readLinkAttribute(link, 'href', createReadLink(url, resolveUrlFn))
  const linked = parsePrlogUrl(linkUrl ?? '')

  if (linked && isLooseMatch(linked.pressroomId, parsed.pressroomId)) {
    return linked
  }

  return parsed
}

export const prlogHandler: PlatformHandler = {
  match: (url) => {
    return parsePrlogUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getPrlogPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return [
      feeds.getFeedEntry('press-releases', {
        values: { pressroomId: page.pressroomId },
        rawValues: prlog.pages.readUrl(url)?.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
