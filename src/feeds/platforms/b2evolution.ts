import { execOn } from 'trousse'
import { b2evolution } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils/feeds.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElement, hasMetaContent, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: post-comments, posts.
// Handler needed for: comments.

const assetRegex = /\/rsc\/(?:build|css|js)\//i
const sessionCookieRegex = /^session_b2evo(?:__.+)?$/
const blogFeedHrefRegex = /^(.*[?&])tempskin=_(?:rss2|atom)$/i
const blogCommentsHrefRegex = /^(.*[?&])tempskin=_(?:rss2|atom)&disp=comments$/i
const postCommentsHrefRegex = /[?&]tempskin=_rss2&disp=comments&p=\d+$/i
const notFoundClassRegex = /\b(?:disp_404|error_404)\b/
const skinParamRegex = /(?<=[?&])tempskin=[^&]*&/gi

const feeds = withHintLabels(b2evolution.feeds)

type B2evolutionFeedValues = NonNullable<ReturnType<typeof b2evolution.feeds.readUrl>>['values']

export type B2evolutionPage =
  | { kind: 'blog'; feedValues: B2evolutionFeedValues }
  | { kind: 'post'; feedValues: B2evolutionFeedValues; postCommentsUrl: string }

// Core scripts and styles load from the install's `rsc` directory whatever the skin.
// Some installs before 4.1 load none from there, and kowsarblog.ir renames the generator.
export const isB2evolutionHtml = (content: string): boolean => {
  return assetRegex.test(content) || hasMetaContent(content, 'generator', 'b2evolution')
}

// A shared install names the cookie per site, as `session_b2evo__{site}`.
export const isB2evolutionHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => sessionCookieRegex.test(name))
}

// The first link of the element name whose url matches, resolved against the page.
const findLinkUrl = (
  content: string | undefined,
  name: string,
  regex: RegExp,
  readLink: ReadLinkFn,
): string | undefined => {
  const found = findElement(content, (element) => {
    return element.name === name && regex.test(readLinkAttribute(element, 'href', readLink) ?? '')
  })

  return readLinkAttribute(found, 'href', readLink)
}

// The blog comes from the page, since an unknown blog path answers with the default blog's feeds.
// Newer skins drop the alternate links and keep only the feed widget, whose comments anchor names
// the blog where a category anchor beside it names a category feed.
const getB2evolutionPage = (
  content: string | undefined,
  readLink: ReadLinkFn,
): B2evolutionPage | undefined => {
  // An unknown blog path answers 404 with the default blog's layout and feed links.
  const notFoundElement = findElement(content, (element) => {
    return notFoundClassRegex.test(element.attribs.class ?? '')
  })

  if (notFoundElement) {
    return
  }

  const alternateUrl = findLinkUrl(content, 'link', blogFeedHrefRegex, readLink)
  const commentsUrl = findLinkUrl(content, 'a', blogCommentsHrefRegex, readLink)
  const feedPrefix =
    execOn(blogFeedHrefRegex, alternateUrl)?.[1] ?? execOn(blogCommentsHrefRegex, commentsUrl)?.[1]

  if (feedPrefix === undefined) {
    return
  }

  // A feed link up to its skin, as `…/index.php?blog=2&`, names the blog. A skin repeated in front
  // of it is no part of that. Behind the last `&` no skin can end, and each one there would be read
  // to the end of the link.
  const skinsEnd = feedPrefix.lastIndexOf('&') + 1
  const blogPrefix = feedPrefix.slice(0, skinsEnd).replace(skinParamRegex, '')
  const feedUrl = `${blogPrefix}${feedPrefix.slice(skinsEnd)}tempskin=_rss2`
  const feedValues = b2evolution.feeds.readUrl(feedUrl, { isAnyHost: true })?.values

  if (!feedValues) {
    return
  }

  // Some installs build the post comments feed on the post url, others on the blog url.
  const postCommentsUrl = findLinkUrl(content, 'a', postCommentsHrefRegex, readLink)

  if (postCommentsUrl) {
    return { kind: 'post', feedValues, postCommentsUrl }
  }

  return { kind: 'blog', feedValues }
}

export const b2evolutionHandler: PlatformHandler = {
  match: (url, { content, headers, ...context } = {}) => {
    if (!hasMarker(content, headers, { html: isB2evolutionHtml, headers: isB2evolutionHeaders })) {
      return false
    }

    return getB2evolutionPage(content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = getB2evolutionPage(content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { feedValues } = page

    if (page.kind === 'post') {
      return [
        { uri: page.postCommentsUrl, hint: composeHint('b2evolution:post-comments') },
        pageFeeds.getFeedEntry('posts', { values: feedValues, format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { values: feedValues, format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { values: feedValues, format: 'rss' }),
        pageFeeds.getFeedEntry('comments', { values: feedValues, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { values: feedValues, format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { values: feedValues, format: 'atom' }),
      pageFeeds.getFeedEntry('comments', { values: feedValues, format: 'rss' }),
      pageFeeds.getFeedEntry('comments', { values: feedValues, format: 'atom' }),
    ]
  },
}
