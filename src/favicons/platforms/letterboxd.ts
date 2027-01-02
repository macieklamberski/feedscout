import { isLooseMatch } from 'trousse'
import { letterboxd } from 'urlatlas'
import { gravatar as gravatarIcons, letterboxd as letterboxdIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import {
  findDescendant,
  findElement,
  hasClass,
  readLinkAttribute,
} from '../../common/utils/pages.js'
import type { FaviconEnricher } from '../types.js'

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
  if (letterboxdIcons.readUrl(src)?.row.isPlaceholder) {
    return
  }

  return letterboxdIcons.getMainUrl(src) ?? gravatarIcons.getMainUrl(src) ?? src
}

export const letterboxdHandler: PlatformHandler = {
  match: (url) => {
    return letterboxd.pages.readUrl(url)?.key === 'member'
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = letterboxd.pages.readUrl(url)

    if (page?.key !== 'member') {
      return []
    }

    const { username } = page.values

    // The profile root and the diary answer 403 to non-browser clients, so their content
    // carries no avatar.
    const src = content ? getAvatarSrc(content, username, getReadLink(url, context)) : undefined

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
    getResponseReadLink(response, context),
  )
  const uri = src ? getLargeAvatarUri(src) : undefined

  if (uri) {
    return [uri]
  }

  return []
}
