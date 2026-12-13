import { goodreads } from 'urlatlas'
import { goodreads as goodreadsFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getMetaContent, hasClass } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'goodreads'

const parseAvatar = (html: string): Array<string> => {
  const avatar = findElement(html, (element) => {
    return (
      element.name === 'img' &&
      hasClass(element, 'profilePictureIcon') &&
      Boolean(element.attribs.src)
    )
  })
  const src = avatar?.attribs.src ?? getMetaContent(html, 'og:image')

  if (!src || goodreadsFavicons.readUrl(src)?.key === 'placeholder') {
    return []
  }

  return [goodreadsFavicons.getMainFaviconUrl(src) ?? src]
}

export const goodreadsHandler: PlatformHandler = {
  // A review list redirects clients that are not signed in to the sign-in page, which carries
  // no avatar.
  match: (url) => {
    return goodreads.pages.readUrl(url)?.key === 'user'
  },

  resolve: (url, { content } = {}) => {
    const page = goodreads.pages.readUrl(url)

    if (page?.key !== 'user') {
      return []
    }

    if (!content) {
      return [{ platform, id: page.values.userId, url }]
    }

    return parseAvatar(content).map((uri) => ({ uri }))
  },
}

export const goodreadsEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const response = await context.fetchFn(goodreads.pages.getMainUrl(ref.url) ?? ref.url)

  return parseAvatar(getResponseText(response))
}
