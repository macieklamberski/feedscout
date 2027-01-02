import { goodreads } from 'urlatlas'
import { goodreads as goodreadsIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import {
  getMetaLink,
  getReadLink,
  getResponseReadLink,
  type ReadLinkFn,
} from '../../common/utils/links.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'goodreads'

const parseAvatar = (html: string, readLink: ReadLinkFn): Array<string> => {
  const avatar = findElement(html, (element) => {
    return (
      element.name === 'img' &&
      hasClass(element, 'profilePictureIcon') &&
      readLinkAttribute(element, 'src', readLink) !== undefined
    )
  })
  const src = readLinkAttribute(avatar, 'src', readLink) ?? getMetaLink(html, 'og:image', readLink)

  if (!src || goodreadsIcons.readUrl(src)?.row.isPlaceholder) {
    return []
  }

  return [goodreadsIcons.getMainUrl(src) ?? src]
}

export const goodreadsHandler: PlatformHandler = {
  // A review list redirects clients that are not signed in to the sign-in page, which carries
  // no avatar.
  match: (url) => {
    return goodreads.pages.readUrl(url)?.key === 'user'
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = goodreads.pages.readUrl(url)

    if (page?.key !== 'user') {
      return []
    }

    if (!content) {
      return [{ platform, id: page.values.userId, url }]
    }

    return parseAvatar(content, getReadLink(url, context)).map((uri) => ({ uri }))
  },
}

export const goodreadsEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const userUrl = goodreads.pages.getMainUrl(ref.url) ?? ref.url
  const response = await context.fetchFn(userUrl)

  return parseAvatar(getResponseText(response), getResponseReadLink(response, context))
}
