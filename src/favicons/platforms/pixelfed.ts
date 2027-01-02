import { pixelfed } from 'urlatlas'
import { pixelfed as pixelfedIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getMetaLink, getReadLink, getResponseReadLink } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { isPixelfedHeaders, isPixelfedHtml } from '../../feeds/platforms/pixelfed.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'pixelfed'

// An account without an uploaded avatar carries the instance's default avatar.
const getAvatar = (image: string | undefined): string | undefined => {
  if (!image || pixelfedIcons.readUrl(image, { isAnyHost: true })?.row.isPlaceholder) {
    return
  }

  return pixelfedIcons.getMainUrl(image) ?? image
}

export const pixelfedHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isPixelfedHtml, headers: isPixelfedHeaders })) {
      return false
    }

    return pixelfed.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const username = pixelfed.pages.readUrl(url, { isAnyHost: true })?.values.username

    if (!username) {
      return []
    }

    const avatar = getAvatar(getMetaLink(content ?? '', 'og:image', getReadLink(url, context)))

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

  const api = pixelfedIcons.forSite(ref.url)?.getIconEntry('user', { username: ref.id })

  if (!api) {
    return
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getAvatar(getResponseReadLink(response, context)(value))

  if (avatar) {
    return [avatar]
  }

  return []
}
