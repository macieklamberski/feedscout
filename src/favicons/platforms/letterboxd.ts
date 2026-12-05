import { escapeRegex } from 'trousse'
import { gravatar, letterboxd } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findDescendant, findElement, hasClass } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'letterboxd'

// Member pages link the member's own avatar to their profile root, while avatars of other
// members on the same page link elsewhere.
const getAvatarSrc = (content: string, username: string): string | undefined => {
  const profileRegex = new RegExp(`^/${escapeRegex(username)}/?$`, 'i')
  const link = findElement(content, (element) => {
    return (
      element.name === 'a' &&
      hasClass(element, 'avatar') &&
      profileRegex.test(element.attribs.href ?? '')
    )
  })

  if (!link) {
    return
  }

  const image = findDescendant(link, (element) => element.name === 'img')

  return image?.attribs.src
}

// A Gravatar is upsized with a `default` that answers 404 when it is missing.
const getLargeAvatarUri = (src: string): string | undefined => {
  if (letterboxd.favicons.readUrl(src)?.key === 'placeholder') {
    return
  }

  return (
    letterboxd.favicons.getMainFaviconUrl(src) ?? gravatar.favicons.getMainFaviconUrl(src) ?? src
  )
}

export const letterboxdHandler: PlatformHandler = {
  match: (url) => {
    return letterboxd.pages.readUrl(url)?.key === 'member'
  },

  resolve: (url, content) => {
    const page = letterboxd.pages.readUrl(url)

    if (page?.key !== 'member') {
      return []
    }

    const { username } = page.values

    // The profile root and the diary answer 403 to non-browser clients, so their content
    // carries no avatar.
    const src = content ? getAvatarSrc(content, username) : undefined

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

  const response = await context.fetchFn(`https://letterboxd.com/${ref.id}/films/`)

  const src = getAvatarSrc(getResponseText(response), ref.id)
  const uri = src ? getLargeAvatarUri(src) : undefined

  if (uri) {
    return [uri]
  }

  return []
}
