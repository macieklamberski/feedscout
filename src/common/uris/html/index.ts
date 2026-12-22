import { Parser } from 'htmlparser2'
import { addMissingScheme, isPresent, parseUrl } from 'trousse'
import { composeHelperHooks } from '../../discover/defaults.js'
import { resolveCallerUrl } from '../../discover/utils.js'
import type { RepairUrlFn, ResolveUrlFn } from '../../types.js'
import { keepUrlFn, repairAndResolveUrl, resolveBaseHref } from '../../utils.js'
import { createHtmlUrisHandlers } from './handlers.js'
import type { HtmlMethodContext, HtmlMethodOptions } from './types.js'

type HtmlLinks = { uris: Array<string>; baseHref?: string }

// The feed links of a page as written, and its <base href>.
export const readHtmlLinks = (html: string, options: HtmlMethodOptions): HtmlLinks => {
  const context: HtmlMethodContext = {
    discoveredUris: new Set<string>(),
    currentAnchor: { href: '', text: '' },
    isInsideRawText: false,
    options,
  }

  const handlers = createHtmlUrisHandlers(context)
  const parser = new Parser(handlers, { decodeEntities: true })

  parser.write(html)
  parser.end()

  return { uris: [...context.discoveredUris], baseHref: context.baseHref }
}

// The HTML method on a base url the hooks already read, with the resolve that runs the repair. The
// repair on its own is read only when the page has no base.
export const readHtmlUris = (
  html: string,
  options: HtmlMethodOptions,
  resolveUrlFn: ResolveUrlFn,
  repairUrlFn: RepairUrlFn = keepUrlFn,
): Array<string> => {
  const { uris, baseHref } = readHtmlLinks(html, options)
  const base = resolveBaseHref(baseHref, options.baseUrl, resolveUrlFn)
  const resolvedUris = uris
    .map((uri) => {
      // With no base and no page URL a relative link has nothing to resolve against, so it stays
      // as written. The repair comes first, since `http//example.com` is absolute only after it.
      const repairedUri = base ? uri : repairUrlFn(uri)

      // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one before the hooks read it.
      if (!base && repairedUri && !parseUrl(repairedUri)) {
        return uri
      }

      return repairAndResolveUrl(uri, base, resolveUrlFn)
    })
    .filter(isPresent)

  // Two spellings the url hooks answer with one url count once.
  return [...new Set(resolvedUris)]
}

export const discoverUrisFromHtml = (html: string, options: HtmlMethodOptions): Array<string> => {
  const hooks = composeHelperHooks(options)
  const baseUrl = options.baseUrl ? resolveCallerUrl(options.baseUrl, hooks) : undefined

  const uris = readHtmlUris(
    html,
    { ...options, baseUrl },
    hooks.link.resolveUrl,
    hooks.link.repairUrl,
  )

  // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells a base url the hooks refused from text that names no url.
  const isRefusedBase = !baseUrl && parseUrl(addMissingScheme(options.baseUrl ?? ''))

  if (!isRefusedBase) {
    return uris
  }

  // A caller would join a relative link to the base url the hooks refused.
  // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one.
  return uris.filter((uri) => parseUrl(uri))
}
