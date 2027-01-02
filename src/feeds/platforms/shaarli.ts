import { shaarli } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElement, hasElementWithId } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type ShaarliPage = { scheme: string; host: string; base?: Array<string> }

const feeds = withHintLabels(shaarli.feeds)

export const isShaarliHtml = (content: string): boolean => {
  return hasElementWithId(content, 'shaarli-menu')
}

export const isShaarliHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('shaarli')
}

// Shaarli 0.12 and later print the mount path in `js_base_path`. Older installs
// route every page through one `index.php`, so its directory is the mount path.
const getShaarliPage = (url: string, content: string | undefined): ShaarliPage | undefined => {
  const page = shaarli.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const { scheme, host } = page.values
  const input = findElement(content, (element) => {
    return element.name === 'input' && element.attribs.name === 'js_base_path'
  })
  const basePath = input?.attribs.value

  if (basePath === undefined) {
    return { scheme, host, base: page.values.base }
  }

  return { scheme, host, base: basePath.split('/').filter(Boolean) }
}

export const shaarliHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isShaarliHtml, headers: isShaarliHeaders })
  },

  resolve: (url, { content } = {}) => {
    const page = getShaarliPage(url, content)

    if (!page) {
      return []
    }

    return [
      feeds.getFeedSpellings('posts', { values: page, format: 'rss' }),
      feeds.getFeedEntry('posts', { values: page, format: 'atom' }),
    ]
  },
}
