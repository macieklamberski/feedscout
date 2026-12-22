import type { PlatformHandler } from '../../common/uris/platform/types.js'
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

/** @deprecated Reddit answers 403 to its about.json, so no icon can be read. */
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

/** @deprecated Reddit answers 403 to its about.json, so no icon can be read. */
export const redditEnricher: FaviconEnricher = (ref) => {
  if (ref.platform !== platform) {
    return
  }

  return []
}
