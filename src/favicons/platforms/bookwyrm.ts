import { bookwyrm } from 'urlatlas'
import { bookwyrm as bookwyrmIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'
import { bookwyrmHandler as bookwyrmFeedHandler } from '../../feeds/platforms/bookwyrm.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'bookwyrm'

const findAvatarUrl = (content: string | undefined, readLink: ReadLinkFn): string | undefined => {
  const avatar = findElement(content, (element) => {
    return (
      element.name === 'img' &&
      hasClass(element, 'avatar') &&
      readLinkAttribute(element, 'src', readLink) !== undefined
    )
  })

  return readLinkAttribute(avatar, 'src', readLink)
}

// Users who never uploaded an avatar get the instance's default one.
const isPlaceholder = (image: string): boolean => {
  return bookwyrmIcons.readUrl(image, { isAnyHost: true })?.row.isPlaceholder === true
}

export const bookwyrmHandler: PlatformHandler = {
  match: bookwyrmFeedHandler.match,

  resolve: (url, { content, ...context } = {}) => {
    const page = bookwyrm.pages.readUrl(url, { isAnyHost: true })

    if (!page) {
      return []
    }

    // Only the profile page carries the avatar, so other user pages go to the actor JSON.
    const avatarUrl =
      page.key === 'profile' ? findAvatarUrl(content, getReadLink(url, context)) : undefined

    if (!avatarUrl) {
      return [{ platform, id: page.values.username, url }]
    }

    if (isPlaceholder(avatarUrl)) {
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
  const api = bookwyrmIcons.forSite(ref.url)?.getIconEntry('profile', values, { rawValues })

  if (!api) {
    return
  }

  const response = await context.fetchFn(api.uri)
  const iconUrl = getResponseReadLink(
    response,
    context,
  )(getPointedUrl(parseResponseJson(response), api.pointers))

  if (!iconUrl || isPlaceholder(iconUrl)) {
    return []
  }

  return [iconUrl]
}
