import { isAnyOf } from 'trousse'
import { velog as velogIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'
import { parseVelogUrl } from '../../feeds/platforms/velog.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'velog'

// Velog serves the raw upload, which is not always square, and shows a placeholder for every user
// who has not uploaded an avatar.
const getSquareAvatar = (image: string | undefined): string | undefined => {
  if (!image || velogIcons.readUrl(image)?.row.isPlaceholder) {
    return
  }

  return velogIcons.getMainUrl(image) ?? image
}

const findProfileImageUrl = (
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const image = findElement(content, (element) => {
    return (
      element.name === 'img' &&
      isAnyOf(element.attribs.alt, 'profile') &&
      readLinkAttribute(element, 'src', readLink) !== undefined
    )
  })

  return readLinkAttribute(image, 'src', readLink)
}

export const velogHandler: PlatformHandler = {
  match: (url) => {
    return parseVelogUrl(url)?.kind === 'user'
  },

  resolve: (url, { content, ...context } = {}) => {
    const parsed = parseVelogUrl(url)

    if (parsed?.kind !== 'user') {
      return []
    }

    const avatar = getSquareAvatar(findProfileImageUrl(content, getReadLink(url, context)))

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

  const api = velogIcons.getIconEntry('user', { username: ref.id })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getSquareAvatar(getResponseReadLink(response, context)(value))

  if (avatar) {
    return [avatar]
  }

  return []
}
