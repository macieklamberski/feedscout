import { isAnyOf } from 'trousse'
import { velog as velogFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'
import { parseVelogUrl } from '../../feeds/platforms/velog.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson } from '../utils.js'

const platform = 'velog'

// Velog serves the raw upload, which is not always square, and shows a placeholder for every user
// who has not uploaded an avatar.
const getSquareAvatar = (value: string | undefined): string | undefined => {
  if (!value || velogFavicons.readUrl(value)?.key === 'placeholder') {
    return
  }

  return velogFavicons.getMainFaviconUrl(value) ?? value
}

const findProfileImageSrc = (content: string | undefined): string | undefined => {
  const image = findElement(content, (element) => {
    return (
      element.name === 'img' &&
      isAnyOf(element.attribs.alt, 'profile') &&
      Boolean(element.attribs.src)
    )
  })

  return image?.attribs.src
}

export const velogHandler: PlatformHandler = {
  match: (url) => {
    return parseVelogUrl(url)?.kind === 'user'
  },

  resolve: (url, { content } = {}) => {
    const parsed = parseVelogUrl(url)

    if (parsed?.kind !== 'user') {
      return []
    }

    const avatar = getSquareAvatar(findProfileImageSrc(content))

    if (!avatar) {
      return [{ platform, id: parsed.username, url }]
    }

    return [{ uri: avatar }]
  },
}

export const velogEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = velogFavicons.getFaviconEntry('api', { values: { username: ref.id } })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const avatar = getSquareAvatar(getPointedUrl(parseResponseJson(response), api.pointers))

  if (avatar) {
    return [avatar]
  }

  return []
}
