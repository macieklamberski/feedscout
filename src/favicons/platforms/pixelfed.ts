import { composeQuery, getOrigin, isNonEmptyString } from 'trousse'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent, hasMarker } from '../../common/utils.js'
import { isPixelfedHtml, parsePixelfedUrl } from '../../feeds/platforms/pixelfed.js'
import type { FaviconEnricher } from '../types.js'
import { parseResponseJson } from '../utils.js'

const platform = 'pixelfed'

// An account without an uploaded avatar carries /storage/avatars/default.jpg or default.png.
const defaultAvatarRegex = /\/avatars\/default\.[a-z]+(?:\?|$)/i

const isAvatar = (value: unknown): value is string => {
  return isNonEmptyString(value) && !defaultAvatarRegex.test(value)
}

export const pixelfedHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isPixelfedHtml }, url)) {
      return false
    }

    return parsePixelfedUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const username = parsePixelfedUrl(url)?.username

    if (!username) {
      return []
    }

    const ogImage = getMetaContent(content ?? '', 'og:image')

    if (isAvatar(ogImage)) {
      return [{ uri: ogImage }]
    }

    return [{ platform, id: username, url }]
  },
}

export const pixelfedEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const origin = getOrigin(ref.url)

  if (!origin) {
    return
  }

  const response = await context.fetchFn(
    `${origin}/api/v1/accounts/lookup${composeQuery({ acct: ref.id })}`,
  )
  const data = parseResponseJson(response)

  if (isAvatar(data.avatar)) {
    return [data.avatar]
  }

  return []
}
