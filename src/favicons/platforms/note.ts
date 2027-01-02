import { isNonEmptyString, parseJson } from 'trousse'
import { note } from 'urlatlas'
import { note as noteIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink } from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'note'

// The page payload is a JSON string inside `self.__next_f.push`, so its quotes arrive escaped.
// length: extracts a \u escape of four hex digits
const profileImageUrlRegex = /profileImageUrl\\?":\\?"((?:[^"\\]|\\u[\da-f]{4})+)/i

const getOwner = (url: string): string | undefined => {
  const page = note.pages.readUrl(url)

  if (page?.key === 'note' || page?.key === 'user' || page?.key === 'magazine') {
    return page.values.username
  }
}

const parseProfileImageUrl = (content: string): string | undefined => {
  const match = profileImageUrlRegex.exec(content)

  if (!match?.[1]) {
    return
  }

  // A broken page payload must not hide the creators API, which the ref falls back to.
  return parseJson<string>(`"${match[1]}"`)
}

export const noteHandler: PlatformHandler = {
  match: (url) => {
    return !!getOwner(url)
  },

  resolve: (url, { content, ...context } = {}) => {
    const owner = getOwner(url)

    if (!owner) {
      return []
    }

    // A magazine or article page payload describes the magazine or article, not its owner.
    if (note.pages.readUrl(url)?.key === 'user' && content) {
      const src = parseProfileImageUrl(content)
      const profileImageUrl = isNonEmptyString(src) ? getReadLink(url, context)(src) : undefined

      if (profileImageUrl && noteIcons.readUrl(profileImageUrl)?.row.isPlaceholder) {
        return []
      }

      if (profileImageUrl) {
        return [{ uri: profileImageUrl }]
      }
    }

    return [{ platform, id: owner, url }]
  },
}

// An unknown creator returns `data` as a string, so it yields no avatar.
export const noteEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = noteIcons.getIconEntry(
    'user',
    { username: ref.id },
    { rawValues: note.pages.readUrl(ref.url)?.rawValues },
  )

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const profileImageUrl = getResponseReadLink(response, context)(value)

  if (!profileImageUrl || noteIcons.readUrl(profileImageUrl)?.row.isPlaceholder) {
    return []
  }

  return [profileImageUrl]
}
