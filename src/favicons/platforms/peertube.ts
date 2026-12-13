import { isNonEmptyString } from 'trousse'
import { peertube } from 'urlatlas'
import { peertube as peertubeFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink, hasMarker } from '../../common/utils.js'
import { isPeertubeHeaders } from '../../feeds/platforms/peertube.js'
import type { FaviconEnricher } from '../types.js'
import { getPointerValue, parseResponseJson, resolveResponseUrl } from '../utils.js'

type Avatar = {
  width?: number
  path?: string
}

const platform = 'peertube'

const getProfileId = (url: string): string | undefined => {
  const page = peertube.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'channel') {
    return `c/${page.values.name}`
  }

  if (page?.key === 'account') {
    return `a/${page.values.name}`
  }
}

export const peertubeHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { headers: isPeertubeHeaders }, url)) {
      return false
    }

    return Boolean(getProfileId(url))
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const id = getProfileId(url)

    if (!id) {
      return []
    }

    const readLink = createReadLink(url, resolveUrlFn)
    const ogImage = content ? getMetaLink(content, 'og:image', readLink) : undefined

    if (!ogImage) {
      return [{ platform, id, url }]
    }

    return [{ uri: peertubeFavicons.getMainFaviconUrl(ogImage, { isAnyHost: true }) ?? ogImage }]
  },
}

export const peertubeEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const page = peertube.pages.readUrl(ref.url, { isAnyHost: true })

  if (!page) {
    return
  }

  // The page key names the `api` row variant.
  if (page.key !== 'channel' && page.key !== 'account') {
    return []
  }

  const api = peertubeFavicons.getFaviconEntry('api', {
    values: page.values,
    rawValues: page.rawValues,
    variant: page.key,
  })
  const [pointer] = api?.pointers ?? []

  if (!api || !pointer) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const data = getPointerValue(parseResponseJson(response), pointer)
  const avatars: Array<Avatar> = Array.isArray(data) ? data : []

  const largest = avatars
    .filter((avatar) => isNonEmptyString(avatar.path))
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]

  // The avatar path is absolute on the instance.
  const avatarUrl = resolveResponseUrl(largest?.path, response, context)

  if (avatarUrl) {
    return [avatarUrl]
  }

  return []
}
