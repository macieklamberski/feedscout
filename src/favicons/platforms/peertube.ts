import { isNonEmptyString, parseUrl } from 'trousse'
import { peertube } from 'urlatlas'
import { peertube as peertubeFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent, hasMarker } from '../../common/utils.js'
import { isPeertubeHeaders } from '../../feeds/platforms/peertube.js'
import type { FaviconEnricher } from '../types.js'
import { getPointerValue, parseResponseJson } from '../utils.js'

type Avatar = {
  width?: number
  path?: string
}

const platform = 'peertube'

// The id prefix names the `api` row variant.
const apiVariants: Record<string, string> = {
  c: 'channel',
  a: 'account',
}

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
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isPeertubeHeaders }, url)) {
      return false
    }

    return Boolean(getProfileId(url))
  },

  resolve: (url, content) => {
    const id = getProfileId(url)

    if (!id) {
      return []
    }

    const ogImage = content ? getMetaContent(content, 'og:image') : undefined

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

  const [kind, name] = ref.id.split('/')
  const variant = apiVariants[kind]

  if (!variant) {
    return []
  }

  const values = { scheme: page.values.scheme, host: page.values.host, name }
  const api = peertubeFavicons.getFaviconEntry('api', {
    values,
    rawValues: page.rawValues,
    variant,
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
  const avatarUrl = parseUrl(largest?.path, ref.url)?.href

  if (avatarUrl) {
    return [avatarUrl]
  }

  return []
}
