import { Parser } from 'htmlparser2'
import { isPresent, parseUrl } from 'trousse'
import { repairAndResolveUrl } from '../../utils.js'
import { createHtmlUrisHandlers } from './handlers.js'
import type { HtmlMethodContext, HtmlMethodOptions } from './types.js'

export const discoverUrisFromHtml = (html: string, options: HtmlMethodOptions): Array<string> => {
  const context: HtmlMethodContext = {
    discoveredUris: new Set<string>(),
    currentAnchor: { href: '', text: '' },
    options,
  }

  const handlers = createHtmlUrisHandlers(context)
  const parser = new Parser(handlers, { decodeEntities: true })

  parser.write(html)
  parser.end()

  const uris = [...context.discoveredUris]
  const { baseUrl, resolveUrlFn } = options
  // A <base href> the caller's hooks refuse counts as no base, as in a browser.
  const base = context.baseHref
    ? (repairAndResolveUrl(context.baseHref, baseUrl, resolveUrlFn) ?? baseUrl)
    : baseUrl

  // With no base and no page URL a relative link has nothing to resolve against.
  if (!base || !parseUrl(base)) {
    return uris
  }

  return uris.map((uri) => repairAndResolveUrl(uri, base, resolveUrlFn)).filter(isPresent)
}
