import { Parser } from 'htmlparser2'
import { isPresent, parseUrl } from 'trousse'
import { composeDiscoverHooks } from '../../discover/defaults.js'
import { stripHash } from '../../discover/utils.js'
import type { RepairUrlFn, ResolveUrlFn } from '../../types.js'
import { resolveBaseHref } from '../../utils.js'
import { createHtmlUrisHandlers } from './handlers.js'
import type { HtmlMethodContext, HtmlMethodOptions } from './types.js'

type HtmlLinks = { uris: Array<string>; anchorHrefs: Set<string>; baseHref?: string }

// The feed links of a page as written, and its <base href>.
export const readHtmlLinks = (
  html: string,
  options: HtmlMethodOptions,
  repairUrlFn?: RepairUrlFn,
): HtmlLinks => {
  const context: HtmlMethodContext = {
    discoveredUris: new Set<string>(),
    anchorHrefs: new Set<string>(),
    currentAnchor: { href: '', text: '' },
    isInsideRawText: false,
    repairUrlFn,
    options,
  }

  const handlers = createHtmlUrisHandlers(context)
  const parser = new Parser(handlers, { decodeEntities: true })

  parser.write(html)
  parser.end()

  return {
    uris: [...context.discoveredUris],
    anchorHrefs: context.anchorHrefs,
    baseHref: context.baseHref,
  }
}

// The HTML method on a base url the hooks already read, with the resolve that runs the repair. The
// repair on its own is read only when the page has no base.
export const readHtmlUris = (
  html: string,
  options: HtmlMethodOptions,
  resolveUrlFn: ResolveUrlFn,
  repairUrlFn?: RepairUrlFn,
): Array<string> => {
  const { uris, anchorHrefs, baseHref } = readHtmlLinks(html, options, repairUrlFn)
  const base = resolveBaseHref(baseHref, options.baseUrl, resolveUrlFn)
  const resolvedUris = uris
    .map((uri) => {
      // With no base and no page URL a relative link has nothing to resolve against, so it stays
      // as written. The repair comes first, since `http//example.com` is absolute only after it.
      const repairedUri = base ? uri : repairUrlFn?.(uri)

      // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one before the hooks read it.
      if (!base && repairedUri && !parseUrl(repairedUri)) {
        return uri
      }

      const resolvedUri = resolveUrlFn(uri, base)

      // The part after `#` never reaches the server, so anchors to the parts of one feed are one
      // link. An escaped `&` left in the href holds a `#` until it is resolved.
      if (resolvedUri && anchorHrefs.has(uri)) {
        return stripHash(resolvedUri)
      }

      return resolvedUri
    })
    .filter(isPresent)

  // Two spellings the url hooks answer with one url count once.
  return [...new Set(resolvedUris)]
}

export const discoverUrisFromHtml = (html: string, options: HtmlMethodOptions): Array<string> => {
  const hooks = composeDiscoverHooks(options)
  const baseUrl = hooks.resolveTypedUrl(options.baseUrl)
  const uris = readHtmlUris(html, { ...options, baseUrl }, hooks.resolveUrl, hooks.repairUrl)

  // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells a base url the hooks refused from text that names no url.
  if (baseUrl || !parseUrl(options.baseUrl)) {
    return uris
  }

  // A caller would join a relative link to the base url the hooks refused.
  // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one.
  return uris.filter((uri) => parseUrl(uri))
}
