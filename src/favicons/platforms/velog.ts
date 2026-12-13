import { isAnyOf } from 'trousse'
import { velog as velogFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findElement,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'
import { parseVelogUrl } from '../../feeds/platforms/velog.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson, resolveResponseUrl } from '../utils.js'

const platform = 'velog'

// Velog serves the raw upload, which is not always square, and shows a placeholder for every user
// who has not uploaded an avatar.
const getSquareAvatar = (image: string | undefined): string | undefined => {
  if (!image || velogFavicons.readUrl(image)?.key === 'placeholder') {
    return
  }

  return velogFavicons.getMainFaviconUrl(image) ?? image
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

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const parsed = parseVelogUrl(url)

    if (parsed?.kind !== 'user') {
      return []
    }

    const avatar = getSquareAvatar(findProfileImageUrl(content, createReadLink(url, resolveUrlFn)))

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
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getSquareAvatar(resolveResponseUrl(value, response, context))

  if (avatar) {
    return [avatar]
  }

  return []
}
