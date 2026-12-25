import type { Handler } from 'htmlparser2'
import { endsWithAnyOf, includesAnyOf, parseUrl, placeholderBaseUrl } from 'trousse'
import { matchesAnyOfLinkSelectors } from '../../utils.js'
import type { HtmlMethodContext } from './types.js'

const rawTextTags = ['style', 'script']
// An Atom feed writes its links as <link> elements, and their base on its root.
const feedRootTags = ['feed', 'rss', 'rdf:rdf']

export const handleOpenTag = (
  context: HtmlMethodContext,
  name: string,
  attribs: Record<string, string>,
  _isImplied?: boolean,
): void => {
  if (rawTextTags.includes(name)) {
    context.isInsideRawText = true
  }

  // The first <base> with an href is the base, an empty one naming the page itself.
  if (name === 'base' && context.baseHref === undefined && attribs.href !== undefined) {
    context.baseHref = attribs.href.trim()
  }

  if (feedRootTags.includes(name) && context.baseHref === undefined) {
    context.baseHref = attribs['xml:base']
  }

  if (name === 'link' && attribs.href) {
    const rel = attribs.rel?.toLowerCase()

    if (!rel) {
      return
    }

    if (matchesAnyOfLinkSelectors(rel, attribs.type, context.options.linkSelectors)) {
      context.discoveredUris.add(attribs.href)
    }
  }

  // Extract anchor elements by href suffix or track for text matching.
  if (name === 'a' && attribs.href) {
    // The patterns read the href repaired, and it is kept as written.
    const href = context.repairUrlFn?.(attribs.href, context.options.baseUrl) ?? attribs.href

    // Skip if href contains ignored patterns.
    if (includesAnyOf(href, context.options.anchorIgnoredUris)) {
      context.currentAnchor.href = ''
      context.currentAnchor.text = ''
      return
    }

    // Store href for potential text matching.
    context.currentAnchor.href = attribs.href
    context.currentAnchor.text = ''

    // Check if href ends with any anchor URI pattern.
    if (endsWithAnyOf(href, context.options.anchorUris)) {
      context.discoveredUris.add(attribs.href)
    }

    // Match feed path segments against the pathname only, so a feed path embedded in a wrapper's
    // query string (e.g. ?add=https://site/rss/x) does not count as a feed.
    if (context.options.anchorPathSegments?.length) {
      // biome-ignore lint/plugin/noUrlHookBypass: Only the path is read, from an href the hooks repaired above.
      const pathname = parseUrl(href, placeholderBaseUrl)?.pathname

      if (pathname && includesAnyOf(pathname, context.options.anchorPathSegments)) {
        context.discoveredUris.add(attribs.href)
      }
    }
  }

  // Match feed-related labels in configured attributes, covering icon-only links with no visible
  // text. This runs both for the anchor itself (e.g. <a title="RSS feed">) and for any descendant
  // element while the anchor is open (e.g. Framer renders the icon as a child element whose only
  // signal is <div data-framer-name="RSS Icon">). Ignored anchors already cleared currentAnchor.href
  // above, so neither they nor their descendants are scanned.
  if (context.currentAnchor.href && context.options.anchorAttributes?.length) {
    for (const attribute of context.options.anchorAttributes) {
      const value = attribs[attribute]

      if (value && includesAnyOf(value, context.options.anchorLabels)) {
        context.discoveredUris.add(context.currentAnchor.href)
        break
      }
    }
  }

  if (
    context.currentAnchor.href &&
    name === 'img' &&
    includesAnyOf(attribs.alt, context.options.anchorImageLabels ?? [])
  ) {
    context.discoveredUris.add(context.currentAnchor.href)
  }
}

export const handleText = (context: HtmlMethodContext, text: string): void => {
  // The parser hands over the CSS or JS inside a <style> or <script> as text.
  if (context.isInsideRawText) {
    return
  }

  // Accumulate text content for current anchor.
  if (context.currentAnchor.href) {
    context.currentAnchor.text += text
  }
}

export const handleCloseTag = (
  context: HtmlMethodContext,
  name: string,
  _isImplied?: boolean,
): void => {
  if (rawTextTags.includes(name)) {
    context.isInsideRawText = false
  }

  // Check anchor text patterns when anchor closes.
  if (name === 'a' && context.currentAnchor.href) {
    const anchorText = context.currentAnchor.text.trim()

    // Check if anchor text contains any label pattern.
    if (anchorText && includesAnyOf(anchorText, context.options.anchorLabels)) {
      context.discoveredUris.add(context.currentAnchor.href)
    }

    context.currentAnchor.href = ''
    context.currentAnchor.text = ''
  }
}

export const createHtmlUrisHandlers = (context: HtmlMethodContext): Partial<Handler> => {
  return {
    onopentag: (name, attribs, isImplied) => {
      return handleOpenTag(context, name, attribs, isImplied)
    },
    ontext: (text) => {
      return handleText(context, text)
    },
    onclosetag: (name, isImplied) => {
      return handleCloseTag(context, name, isImplied)
    },
  }
}
