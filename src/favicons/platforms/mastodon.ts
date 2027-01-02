import { parseUrl } from 'trousse'
import { mastodon } from 'urlatlas'
import { mastodon as mastodonIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { isMastodonHeaders, isMastodonHtml } from '../../feeds/platforms/mastodon.js'
import type { FaviconEnricher } from '../types.js'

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

    return hasMarker(content, headers, { html: isMastodonHtml, headers: isMastodonHeaders })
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

  // biome-ignore lint/plugin/noUrlHookBypass: The ref url is the page url, which came through the url hooks in the Platform method.
  const hostname = parseUrl(ref.url)?.hostname

  if (!hostname) {
    return
  }

  // The API is asked on the hostname, without the port the page URL carries.
  const values = { scheme: 'https', host: hostname, username: ref.id }
  const api = mastodonIcons.getIconEntry('profile', values)

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getResponseReadLink(response, context)(value)

  if (!avatar || mastodonIcons.readUrl(avatar, { isAnyHost: true })?.row.isPlaceholder) {
    return []
  }

  return [avatar]
}
