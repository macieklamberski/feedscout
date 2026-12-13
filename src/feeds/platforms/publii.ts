import { execOn, getOrigin } from 'trousse'
import { publii } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, hasMarker, hasMetaContent, isRootOfPage } from '../../common/utils.js'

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
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const mediaSiteUrl = execOn(mediaUrlRegex, content)?.groups?.siteUrl
  const siteUrl = createReadLink(url, resolveUrlFn)(mediaSiteUrl)

  if (!siteUrl || !isRootOfPage(siteUrl, url)) {
    return
  }

  return siteUrl
}

// Without a media link that holds the page, the generator meta alone puts the site at the origin.
export const getPubliiPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): PubliiPage | undefined => {
  const mediaSiteUrl = getMediaSiteUrl(url, content, resolveUrlFn)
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
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    if (!content || !hasMarker(content, headers, { html: isPubliiHtml }, url)) {
      return false
    }

    return getPubliiPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getPubliiPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    return [
      feeds.getFeedEntry('posts', { values: page.site, format: 'atom' }),
      feeds.getFeedEntry('posts', { values: page.site, format: 'json' }),
    ]
  },
}
