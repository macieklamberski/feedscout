import { postype } from 'urlatlas'
import { postype as postypeIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import {
  getMetaLink,
  getReadLink,
  getResponseReadLink,
  type ReadLinkFn,
} from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'postype'

// A channel without an avatar carries a placeholder as its og:image.
const parseAvatar = (html: string, readLink: ReadLinkFn): string | undefined => {
  const image = getMetaLink(html, 'og:image', readLink)

  if (!image || postypeIcons.readUrl(image)?.row.isPlaceholder) {
    return
  }

  return postypeIcons.getMainUrl(image) ?? image
}

export const postypeHandler: PlatformHandler = {
  match: (url) => {
    return postype.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = postype.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A post page carries the post cover as its og:image.
    if (content && page.key === 'channel') {
      const avatar = parseAvatar(content, getReadLink(url, context))

      if (avatar) {
        return [{ uri: avatar }]
      }
    }

    return [{ platform, id: page.values.channel, url }]
  },
}

export const postypeEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const rawValues = postype.pages.readUrl(ref.url)?.rawValues
  const channelUrl = postype.pages.buildUrl('channel', { channel: ref.id }, { rawValues })

  if (!channelUrl) {
    return []
  }

  const response = await context.fetchFn(channelUrl)
  const avatar = parseAvatar(getResponseText(response), getResponseReadLink(response, context))

  if (avatar) {
    return [avatar]
  }

  return []
}
