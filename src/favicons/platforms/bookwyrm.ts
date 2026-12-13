import { parseUrl } from 'trousse'
import { bookwyrm } from 'urlatlas'
import { bookwyrm as bookwyrmFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasClass } from '../../common/utils.js'
import { bookwyrmHandler as bookwyrmFeedHandler } from '../../feeds/platforms/bookwyrm.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson } from '../utils.js'

const platform = 'bookwyrm'

const findAvatarSrc = (content: string | undefined): string | undefined => {
  const avatar = findElement(content, (element) => {
    return element.name === 'img' && hasClass(element, 'avatar') && Boolean(element.attribs.src)
  })

  return avatar?.attribs.src
}

// Users who never uploaded an avatar get the instance's default one.
const isPlaceholder = (image: string): boolean => {
  return bookwyrmFavicons.readUrl(image, { isAnyHost: true })?.key === 'placeholder'
}

export const bookwyrmHandler: PlatformHandler = {
  match: bookwyrmFeedHandler.match,

  resolve: (url, { content } = {}) => {
    const page = bookwyrm.pages.readUrl(url, { isAnyHost: true })

    if (!page) {
      return []
    }

    // Only the profile page carries the avatar, so other user pages go to the actor JSON.
    const avatarSrc = page.key === 'profile' ? findAvatarSrc(content) : undefined

    if (!avatarSrc) {
      return [{ platform, id: page.values.username, url }]
    }

    const avatarUrl = parseUrl(avatarSrc, url)?.href

    if (!avatarUrl || isPlaceholder(avatarUrl)) {
      return []
    }

    return [{ uri: avatarUrl }]
  },
}

export const bookwyrmEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const values = { username: ref.id }
  const rawValues = bookwyrm.pages.readUrl(ref.url, { isAnyHost: true })?.rawValues
  const api = bookwyrmFavicons.forSite(ref.url)?.getFaviconEntry('api', { values, rawValues })

  if (!api) {
    return
  }

  const response = await context.fetchFn(api.uri)
  const iconUrl = getPointedUrl(parseResponseJson(response), api.pointers)

  if (!iconUrl || isPlaceholder(iconUrl)) {
    return []
  }

  return [iconUrl]
}
