import { DomUtils } from 'htmlparser2'
import { includesAnyOf, isString, parseJson } from 'trousse'
import { drupal } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, hasMetaContent } from '../../common/utils.js'
import { isGcsWebPage } from './gcsWeb.js'

// Discoverability: Discoverable without handler.

type DrupalSettings = { path?: { baseUrl?: unknown } }

const feeds = withHintLabels(drupal.feeds)

export const isDrupalHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Drupal')
}

export const isDrupalHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('x-generator'), 'drupal')
}

export type DrupalPage = { kind: 'site'; base?: Array<string> }

// Drupal 8 and later print the install's base path in the settings JSON of every page.
const getBasePath = (content: string | undefined): string | undefined => {
  const script = findElement(content, (element) => {
    return (
      element.name === 'script' &&
      element.attribs['data-drupal-selector'] === 'drupal-settings-json'
    )
  })

  if (!script) {
    return
  }

  const basePath = parseJson<DrupalSettings>(DomUtils.textContent(script))?.path?.baseUrl

  if (!isString(basePath)) {
    return
  }

  return basePath
}

export const getDrupalPage = (url: string, content: string | undefined): DrupalPage | undefined => {
  const page = drupal.pages.readUrl(url, { isAnyHost: true, base: getBasePath(content) })

  if (page) {
    return { kind: 'site', base: page.values.base }
  }

  // A base path that does not hold the page, such as a full url, leaves the feed on the origin.
  if (!drupal.pages.readUrl(url, { isAnyHost: true })) {
    return
  }

  return { kind: 'site' }
}

export const drupalHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    // GCS-web sites run on Drupal, and the GCS-web handler emits their feeds.
    if (isGcsWebPage(url, content)) {
      return false
    }

    return hasMarker(content, headers, { html: isDrupalHtml, headers: isDrupalHeaders }, url)
  },

  resolve: (url, { content } = {}) => {
    const page = getDrupalPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('site', { values: { base: page.base } })]
  },
}
