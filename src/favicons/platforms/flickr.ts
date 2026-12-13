import { execOn, isAnyOf } from 'trousse'
import { flickr } from 'urlatlas'
import { flickr as flickrFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { type Element, findElement, hasClass, repairAndResolveUrl } from '../../common/utils.js'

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

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    // The page owner's 300x300 buddyicon.
    const avatar = findElement(content, isOwnerAvatar)
    const src = execOn(backgroundImageRegex, avatar?.attribs.style)?.[1]
    const uri = src ? repairAndResolveUrl(src, url, resolveUrlFn) : undefined

    if (!uri || flickrFavicons.readUrl(uri)?.key !== 'icon') {
      return []
    }

    return [{ uri }]
  },
}
