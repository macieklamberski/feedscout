import { parseUrl } from 'trousse'
import { mastodon } from 'urlatlas'
import { mastodon as mastodonFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'
import { isMastodonHeaders, isMastodonHtml } from '../../feeds/platforms/mastodon.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson, resolveResponseUrl } from '../utils.js'

const platform = 'mastodon'

const getUsername = (url: string): string | undefined => {
  const page = mastodon.pages.readUrl(url, { isAnyHost: true })

  if (!page || page.key === 'tag') {
    return
  }

  return page.values.username
}

export const mastodonHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!getUsername(url)) {
      return false
    }

    return hasMarker(content, headers, { html: isMastodonHtml, headers: isMastodonHeaders }, url)
  },

  resolve: (url) => {
    const username = getUsername(url)

    if (!username) {
      return []
    }

    return [{ platform, id: username, url }]
  },
}

export const mastodonEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const hostname = parseUrl(ref.url)?.hostname

  if (!hostname) {
    return
  }

  // The API is asked on the hostname, without the port the page URL carries.
  const values = { scheme: 'https', host: hostname, username: ref.id }
  const api = mastodonFavicons.getFaviconEntry('api', { values })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = resolveResponseUrl(value, response, context)

  if (!avatar) {
    return []
  }

  return [avatar]
}
