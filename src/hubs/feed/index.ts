import type { Atom } from 'feedsmith'
import { parseFeed } from 'feedsmith'
import { isNonEmptyString, isRelation } from 'trousse'
import { resolveFeedBaseUrl } from '../../common/discover/utils.js'
import type { ResolveUrlFn } from '../../common/types.js'
import type { HubResult } from '../discover/types.js'
import { toHubResults } from '../utils.js'

// An Atom link with no rel is an alternate link.
// See: https://www.rfc-editor.org/rfc/rfc4287#section-4.2.7.2.
const getLinksWithRel = (
  links: Array<Atom.Link<string>> | undefined,
  rel: string,
): Array<string> => {
  return (
    links
      ?.filter((link) => isRelation(link.rel ?? 'alternate', rel) && link.href)
      .map((link) => link.href as string) ?? []
  )
}

export const discoverHubsFromFeed = (
  content: string,
  baseUrl: string,
  resolveUrlFn: ResolveUrlFn,
): Array<HubResult> => {
  try {
    const parsed = parseFeed(content)
    const { format, feed } = parsed

    // JSON Feed has native hubs support.
    if (format === 'json') {
      const hubUris = (feed.hubs ?? []).map((hub) => hub.url).filter(isNonEmptyString)
      const selfUris = [feed.feed_url].filter(isNonEmptyString)

      return toHubResults(hubUris, selfUris, baseUrl, resolveUrlFn)
    }

    // Get links array based on format.
    const links = format === 'atom' ? feed.links : feed.atom?.links
    const hubUris = getLinksWithRel(links, 'hub')

    if (hubUris.length > 0) {
      const selfUris = getLinksWithRel(links, 'self')

      const linkBaseUrl = resolveFeedBaseUrl(parsed, baseUrl, resolveUrlFn)

      return toHubResults(hubUris, selfUris, baseUrl, resolveUrlFn, linkBaseUrl)
    }
  } catch {
    // Silently fail - content is not a valid feed.
  }

  return []
}
