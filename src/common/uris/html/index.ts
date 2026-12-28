import { Parser } from 'htmlparser2'
import { isPresent, parseUrl } from 'trousse'
import { composeDiscoverHooks } from '../../discover/defaults.js'
import type { RepairUrlFn, ResolveUrlFn } from '../../types.js'
import { resolveBaseHref } from '../../utils.js'
import { createHtmlUrisHandlers } from './handlers.js'
import type { HtmlMethodContext, HtmlMethodOptions } from './types.js'

type HtmlLinks = { uris: Array<string>; declaredUris: Set<string>; baseHref?: string }
type HtmlEntry = { uri: string; isDeclared?: boolean }

// The feed links of a page as written, and its <base href>.
export const readHtmlLinks = (
  html: string,
  options: HtmlMethodOptions,
  repairUrlFn?: RepairUrlFn,
): HtmlLinks => {
  const context: HtmlMethodContext = {
    discoveredUris: new Set<string>(),
    declaredUris: new Set<string>(),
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
    declaredUris: context.declaredUris,
    baseHref: context.baseHref,
  }
}

// The HTML method on a base url the hooks already read, with the resolve that runs the repair. The
// repair on its own is read only when the page has no base.
export const readHtmlEntries = (
  html: string,
  options: HtmlMethodOptions,
  resolveUrlFn: ResolveUrlFn,
  repairUrlFn?: RepairUrlFn,
): Array<HtmlEntry> => {
  const { uris, declaredUris, baseHref } = readHtmlLinks(html, options, repairUrlFn)
  const base = resolveBaseHref(baseHref, options.baseUrl, resolveUrlFn)
  const resolveUri = (uri: string): string | undefined => {
    // With no base and no page URL a relative link has nothing to resolve against, so it stays
    // as written. The repair comes first, since `http//example.com` is absolute only after it.
    const repairedUri = base ? uri : repairUrlFn?.(uri)

    // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one before the hooks read it.
    if (!base && repairedUri && !parseUrl(repairedUri)) {
      return uri
    }

    return resolveUrlFn(uri, base)
  }
  // Two spellings the url hooks answer with one url count once.
  const entries = new Map<string, HtmlEntry>()

  for (const uri of uris) {
    const resolvedUri = resolveUri(uri)

    if (isPresent(resolvedUri)) {
      const isDeclared = declaredUris.has(uri) || entries.get(resolvedUri)?.isDeclared

      entries.set(resolvedUri, isDeclared ? { uri: resolvedUri, isDeclared } : { uri: resolvedUri })
    }
  }

  return [...entries.values()]
}

export const discoverUrisFromHtml = (html: string, options: HtmlMethodOptions): Array<string> => {
  const hooks = composeDiscoverHooks(options)
  const baseUrl = hooks.resolveTypedUrl(options.baseUrl)
  const entries = readHtmlEntries(html, { ...options, baseUrl }, hooks.resolveUrl, hooks.repairUrl)
  const uris = entries.map((entry) => entry.uri)

  // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells a base url the hooks refused from text that names no url.
  if (baseUrl || !parseUrl(options.baseUrl)) {
    return uris
  }

  // A caller would join a relative link to the base url the hooks refused.
  // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one.
  return uris.filter((uri) => parseUrl(uri))
}
