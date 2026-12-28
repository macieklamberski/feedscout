import type { LinkSelector, Pattern, RepairUrlFn, ResolveUrlFn } from '../../types.js'

export type HtmlMethodOptions = {
  baseUrl?: string
  repairUrlFn?: RepairUrlFn
  resolveUrlFn?: ResolveUrlFn
  linkSelectors: Array<LinkSelector>
  anchorUris: Array<Pattern>
  // Matched against the href's pathname only, so a feed path in a wrapper's query string, as
  // `?add=https://site/rss/x`, does not count as a feed.
  anchorPathSegments?: Array<Pattern>
  anchorIgnoredUris: Array<Pattern>
  anchorLabels: Array<Pattern>
  // Matched against anchorLabels, on the anchor and on every element inside it. An icon-only link
  // has no other signal, as Framer's `<div data-framer-name="RSS Icon">`.
  anchorAttributes?: Array<string>
  // Matched against the alt text of an image inside an anchor, the only signal of a plain feed icon.
  anchorImageLabels?: Array<Pattern>
}

export type HtmlMethodContext = {
  discoveredUris: Set<string>
  declaredUris: Set<string> // The ones a <link> element names
  currentAnchor: {
    href: string
    text: string
  }
  isInsideRawText: boolean
  baseHref?: string
  repairUrlFn?: RepairUrlFn // The repair an anchor is matched after
  options: HtmlMethodOptions
}
