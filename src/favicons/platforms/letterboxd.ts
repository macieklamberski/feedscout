import { isLooseMatch } from 'trousse'
import { letterboxd } from 'urlatlas'
import { gravatar as gravatarFavicons, letterboxd as letterboxdFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findDescendant,
  findElement,
  hasClass,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'letterboxd'

// Member pages link the member's own avatar to their profile, while avatars of other members on
// the same page link to theirs.
const getAvatarSrc = (
  content: string,
  username: string,
  readLink: ReadLinkFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    if (element.name !== 'a' || !hasClass(element, 'avatar')) {
      return false
    }

    const page = letterboxd.pages.readUrl(readLinkAttribute(element, 'href', readLink) ?? '')

    return page?.key === 'member' && isLooseMatch(page.values.username, username)
  })

  if (!link) {
    return
  }

  const image = findDescendant(link, (element) => element.name === 'img')

  return readLinkAttribute(image, 'src', readLink)
}

// A Gravatar is upsized with a `default` that answers 404 when it is missing.
const getLargeAvatarUri = (src: string): string | undefined => {
  if (letterboxdFavicons.readUrl(src)?.key === 'placeholder') {
    return
  }

  return letterboxdFavicons.getMainFaviconUrl(src) ?? gravatarFavicons.getMainFaviconUrl(src) ?? src
}

export const letterboxdHandler: PlatformHandler = {
  match: (url) => {
    return letterboxd.pages.readUrl(url)?.key === 'member'
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = letterboxd.pages.readUrl(url)

    if (page?.key !== 'member') {
      return []
    }

    const { username } = page.values

    // The profile root and the diary answer 403 to non-browser clients, so their content
    // carries no avatar.
    const src = content
      ? getAvatarSrc(content, username, createReadLink(url, resolveUrlFn))
      : undefined

    if (!src) {
      return [{ platform, id: username, url }]
    }

    const uri = getLargeAvatarUri(src)

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}

// The films page answers non-browser clients where the profile root does not.
export const letterboxdEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const filmsUrl = letterboxd.pages.buildUrl('films', { username: ref.id })

  if (!filmsUrl) {
    return []
  }

  const response = await context.fetchFn(filmsUrl)

  const src = getAvatarSrc(
    getResponseText(response),
    ref.id,
    createReadLink(filmsUrl, context.resolveUrlFn),
  )
  const uri = src ? getLargeAvatarUri(src) : undefined

  if (uri) {
    return [uri]
  }

  return []
}
