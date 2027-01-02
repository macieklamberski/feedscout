import { isAnyOf } from 'trousse'
import { myanimelist } from 'urlatlas'
import { myanimelist as myanimelistIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'myanimelist'

// The keys that name a user, while news and featured pages belong to the site.
const userKeys = ['profile', 'user']

// A user without an avatar gets a "No Picture" block and no image.
const parseAvatar = (html: string, readLink: ReadLinkFn): Array<string> => {
  const avatar = findElement(html, (element) => {
    return (
      element.name === 'img' &&
      readLinkAttribute(element, 'data-src', readLink) !== undefined &&
      hasClass(element.parent, 'user-image')
    )
  })
  const src = readLinkAttribute(avatar, 'data-src', readLink)

  if (!src || myanimelistIcons.readUrl(src)?.row.isPlaceholder) {
    return []
  }

  return [myanimelistIcons.getMainUrl(src) ?? src]
}

export const myanimelistHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(myanimelist.pages.readUrl(url)?.key, userKeys)
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = myanimelist.pages.readUrl(url)

    if (page?.key !== 'profile' && page?.key !== 'user') {
      return []
    }

    // List and history pages carry no avatar, while the user's profile page does.
    if (page.key !== 'profile' || !content) {
      return [{ platform, id: page.values.username, url }]
    }

    return parseAvatar(content, getReadLink(url, context)).map((uri) => ({ uri }))
  },
}

export const myanimelistEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const rawValues = myanimelist.pages.readUrl(ref.url)?.rawValues
  const profileUrl = myanimelist.pages.buildUrl('profile', { username: ref.id }, { rawValues })

  if (!profileUrl) {
    return []
  }

  const response = await context.fetchFn(profileUrl)

  return parseAvatar(getResponseText(response), getResponseReadLink(response, context))
}
