import { execOn, isAnyOf } from 'trousse'
import { flickr } from 'urlatlas'
import { flickr as flickrIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink } from '../../common/utils/links.js'
import { type Element, findElement, hasClass } from '../../common/utils/pages.js'

const backgroundImageRegex = /background-image:\s*url\(\s*["']?([^)"'#]+)/i

// Pages that show the owner's avatar. Tag pages carry other users' icons, and single photo
// and album pages carry none.
const ownerKeys = ['photostream', 'favorites', 'albums', 'galleries', 'profile']

const isOwnerAvatar = (element: Element): boolean => {
  return hasClass(element, 'avatar') && hasClass(element.parent, 'avatar-container')
}

export const flickrHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(flickr.pages.readUrl(url)?.key, ownerKeys)
  },

  resolve: (url, { content, ...context } = {}) => {
    // The page owner's 300x300 buddyicon.
    const avatar = findElement(content, isOwnerAvatar)
    const src = execOn(backgroundImageRegex, avatar?.attribs.style)?.[1]
    const uri = getReadLink(url, context)(src)

    if (!uri) {
      return []
    }

    const match = flickrIcons.readUrl(uri)

    if (match?.key !== 'profile' || 'isPlaceholder' in match.row) {
      return []
    }

    return [{ uri }]
  },
}
