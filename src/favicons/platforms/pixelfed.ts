import { pixelfed } from 'urlatlas'
import { pixelfed as pixelfedFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink, hasMarker } from '../../common/utils.js'
import { isPixelfedHtml } from '../../feeds/platforms/pixelfed.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson, resolveResponseUrl } from '../utils.js'

const platform = 'pixelfed'

// An account without an uploaded avatar carries the instance's default avatar.
const getAvatar = (image: string | undefined): string | undefined => {
  if (!image || pixelfedFavicons.readUrl(image, { isAnyHost: true })?.key === 'placeholder') {
    return
  }

  return pixelfedFavicons.getMainFaviconUrl(image) ?? image
}

export const pixelfedHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isPixelfedHtml }, url)) {
      return false
    }

    return pixelfed.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const username = pixelfed.pages.readUrl(url, { isAnyHost: true })?.values.username

    if (!username) {
      return []
    }

    const avatar = getAvatar(
      getMetaLink(content ?? '', 'og:image', createReadLink(url, resolveUrlFn)),
    )

    if (avatar) {
      return [{ uri: avatar }]
    }

    return [{ platform, id: username, url }]
  },
}

export const pixelfedEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = pixelfedFavicons.forSite(ref.url)?.getFaviconEntry('api', {
    values: { username: ref.id },
  })

  if (!api) {
    return
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getAvatar(resolveResponseUrl(value, response, context))

  if (avatar) {
    return [avatar]
  }

  return []
}
