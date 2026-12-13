import { pixelfed } from 'urlatlas'
import { pixelfed as pixelfedFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent, hasMarker } from '../../common/utils.js'
import { isPixelfedHtml } from '../../feeds/platforms/pixelfed.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson } from '../utils.js'

const platform = 'pixelfed'

// An account without an uploaded avatar carries the instance's default avatar.
const getAvatar = (value: string | undefined): string | undefined => {
  if (!value || pixelfedFavicons.readUrl(value, { isAnyHost: true })?.key === 'placeholder') {
    return
  }

  return pixelfedFavicons.getMainFaviconUrl(value) ?? value
}

export const pixelfedHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isPixelfedHtml }, url)) {
      return false
    }

    return pixelfed.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const username = pixelfed.pages.readUrl(url, { isAnyHost: true })?.values.username

    if (!username) {
      return []
    }

    const avatar = getAvatar(getMetaContent(content ?? '', 'og:image'))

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
  const avatar = getAvatar(getPointedUrl(parseResponseJson(response), api.pointers))

  if (avatar) {
    return [avatar]
  }

  return []
}
