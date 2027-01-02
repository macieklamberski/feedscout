import { execOn, getOrigin } from 'trousse'
import { publii } from 'urlatlas'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn, readPageUrl } from '../../common/utils/links.js'
import { hasMarker, isRootOfPage } from '../../common/utils/markers.js'
import { hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

// Publii links its media by absolute URL under the site root, as in
// `https://example.com/blog/media/posts/12/cover.jpg`.
const mediaUrlRegex = /["'](?<siteUrl>https?:\/\/[^"'\s]+?)\/media\/(?:website\/|posts\/\d+\/)/i

const feeds = withHintLabels(publii.feeds)

const hasGenerator = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Publii')
}

export const isPubliiHtml = (content: string): boolean => {
  return hasGenerator(content) || mediaUrlRegex.test(content)
}

export type PubliiPage = { kind: 'site'; site: PlatformSite }

// A media link names the site root only when the page sits under it. One on another host is a CDN
// or an image of another site.
const getMediaSiteUrl = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const mediaSiteUrl = execOn(mediaUrlRegex, content)?.groups?.siteUrl
  const siteUrl = readLink(mediaSiteUrl)

  if (!siteUrl || !isRootOfPage(siteUrl, readPageUrl(url, readLink) ?? '')) {
    return
  }

  return siteUrl
}

// Without a media link that holds the page, the generator meta alone puts the site at the origin.
export const getPubliiPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): PubliiPage | undefined => {
  const mediaSiteUrl = getMediaSiteUrl(url, content, readLink)
  const mediaSite = mediaSiteUrl ? readPlatformSite(publii.pages, mediaSiteUrl) : undefined

  if (mediaSite) {
    return { kind: 'site', site: mediaSite }
  }

  if (!content || !hasGenerator(content)) {
    return
  }

  const site = readPlatformSite(publii.pages, getOrigin(url) ?? '')

  if (!site) {
    return
  }

  return { kind: 'site', site }
}

export const publiiHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!content || !hasMarker(content, headers, { html: isPubliiHtml })) {
      return false
    }

    return getPubliiPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getPubliiPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    return [
      feeds.getFeedEntry('posts', { values: page.site, format: 'atom' }),
      feeds.getFeedEntry('posts', { values: page.site, format: 'json' }),
    ]
  },
}
