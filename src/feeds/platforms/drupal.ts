import { DomUtils } from 'htmlparser2'
import { isString } from 'trousse'
import { definePlatformFeeds } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, hasMetaContent } from '../../common/utils.js'
import { isGcsWebPage } from './gcsWeb.js'

// Discoverability: Discoverable without handler.

type DrupalSettings = { path?: { baseUrl?: unknown } }

const drupalRegex = /drupal/i

// A site runs on its own domain, under its base path, and is known only by its marker, so its
// feed is built here but not claimed.
const feeds = definePlatformFeeds([{ key: 'drupal:site', template: '{root}/rss.xml' }])

export const isDrupalHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Drupal')
}

export const isDrupalHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-generator'), 'drupal')
}

export type DrupalPage = { kind: 'site'; baseUrl: string }

// Drupal 8 and later print the install's base path in the settings JSON of every page.
export const getDrupalPage = (url: string, content: string | undefined): DrupalPage => {
  const { origin } = new URL(url)
  const script = findElement(content, (element) => {
    return (
      element.name === 'script' &&
      element.attribs['data-drupal-selector'] === 'drupal-settings-json'
    )
  })

  if (script) {
    try {
      const settings: DrupalSettings = JSON.parse(DomUtils.textContent(script))
      const basePath = settings.path?.baseUrl

      if (isString(basePath) && basePath.startsWith('/') && basePath.endsWith('/')) {
        return { kind: 'site', baseUrl: `${origin}${basePath}` }
      }
    } catch {}
  }

  return { kind: 'site', baseUrl: `${origin}/` }
}

export const drupalHandler: PlatformHandler = {
  match: (url, content, headers) => {
    // GCS-web sites run on Drupal, and the GCS-web handler emits their feeds.
    if (isGcsWebPage(url, content)) {
      return false
    }

    return hasMarker(content, headers, { html: isDrupalHtml, headers: isDrupalHeaders })
  },

  resolve: (url, content) => {
    const page = getDrupalPage(url, content)

    return [feeds.getFeedEntry('drupal:site', { root: page.baseUrl })]
  },
}
