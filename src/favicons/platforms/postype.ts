import { postype } from 'urlatlas'
import { postype as postypeFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'postype'

// A channel without an avatar carries a placeholder as its og:image.
const parseAvatar = (html: string): string | undefined => {
  const image = getMetaContent(html, 'og:image')

  if (!image || postypeFavicons.readUrl(image)?.key === 'placeholder') {
    return
  }

  return postypeFavicons.getMainFaviconUrl(image) ?? image
}

export const postypeHandler: PlatformHandler = {
  match: (url) => {
    return postype.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = postype.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A post page carries the post cover as its og:image.
    if (content && page.key === 'channel') {
      const avatar = parseAvatar(content)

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
  const avatar = parseAvatar(getResponseText(response))

  if (avatar) {
    return [avatar]
  }

  return []
}
