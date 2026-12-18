import { Parser } from 'htmlparser2'
import { isPresent, parseUrl } from 'trousse'
import { repairAndResolveUrl, resolveBaseHref } from '../../utils.js'
import { createHtmlUrisHandlers } from './handlers.js'
import type { HtmlMethodContext, HtmlMethodOptions } from './types.js'

export const discoverUrisFromHtml = (html: string, options: HtmlMethodOptions): Array<string> => {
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

  const uris = [...context.discoveredUris]
  const { baseUrl, resolveUrlFn } = options
  const base = resolveBaseHref(context.baseHref, baseUrl, resolveUrlFn)

  // biome-ignore lint/plugin/noUrlHookBypass: The base is the caller's page url or a base href the hooks resolved, typed as a plain string.
  const resolvableBase = base && parseUrl(base) ? base : undefined
  const resolvedUris = uris
    .map((uri) => {
      // With no base and no page URL a relative link has nothing to resolve against, so it stays
      // as written, while an absolute link still goes through the caller's url hooks.
      // biome-ignore lint/plugin/noUrlHookBypass: The parse only tells an absolute link from a relative one before the hooks read it.
      if (!resolvableBase && !parseUrl(uri)) {
        return uri
      }

      return repairAndResolveUrl(uri, resolvableBase, resolveUrlFn)
    })
    .filter(isPresent)

  // Two spellings the url hooks answer with one url count once.
  return [...new Set(resolvedUris)]
}
