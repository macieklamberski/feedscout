import { reddit } from 'urlatlas'
import { reddit as redditIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import { parseRedditUrl } from '../../feeds/platforms/reddit.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'reddit'

// The id keeps its `r/` or `user/` prefix: a subreddit and a user share one name grammar and
// answer with different icon fields.
const getProfileId = (url: string): string | undefined => {
  const parsed = parseRedditUrl(url)

  if (parsed && 'subreddit' in parsed) {
    return `r/${parsed.subreddit}`
  }

  if (parsed && 'username' in parsed) {
    return `user/${parsed.username}`
  }
}

/** @deprecated Reddit answers 403 to an anonymous client of its about.json. */
export const redditHandler: PlatformHandler = {
  match: (url) => {
    return getProfileId(url) !== undefined
  },

  resolve: (url) => {
    const id = getProfileId(url)

    if (!id) {
      return []
    }

    return [{ platform, id, url }]
  },
}

/** @deprecated Reddit answers 403 to an anonymous client of its about.json. */
export const redditEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const page = reddit.pages.readUrl(ref.url)

  const options = { rawValues: page?.rawValues }
  const api =
    redditIcons.getIconEntry('subreddit', page?.values, options) ??
    redditIcons.getIconEntry('user', page?.values, options)

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const icon = getResponseReadLink(response, context)(value)

  if (!icon) {
    return []
  }

  return [redditIcons.getMainUrl(icon) ?? icon]
}
