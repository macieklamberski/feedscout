import { DomUtils } from 'htmlparser2'
import { includesAnyOf, isString, parseJson } from 'trousse'
import { drupal } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, hasMetaContent } from '../../common/utils/pages.js'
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

export const getDrupalPage = (url: string, content: string | undefined): DrupalPage => {
  const page = drupal.pages.readUrl(url, { isAnyHost: true, base: getBasePath(content) })

  if (page && page.key !== 'blog') {
    return { kind: 'site', base: page.values.base }
  }

  // A base path that does not hold the page, such as a full url, leaves the feed on the origin.
  return { kind: 'site' }
}

export const drupalHandler: PlatformHandler = {
  match: (url, { content, headers, ...context } = {}) => {
    // GCS-web sites run on Drupal, and the GCS-web handler emits their feeds.
    if (isGcsWebPage(url, content, getReadLink(url, { content, ...context }))) {
      return false
    }

    return hasMarker(content, headers, { html: isDrupalHtml, headers: isDrupalHeaders })
  },

  resolve: (url, { content } = {}) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // The settings name a base without the language folder, which the feed of a topic keeps.
    const { base } = getDrupalPage(url, content)
    const page = drupal.pages.readUrl(url, { isAnyHost: true })

    if (page?.key === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('site', { values: { base } }),
      ]
    }

    if (page?.key === 'blog') {
      return [
        pageFeeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('site', { values: { base } }),
      ]
    }

    return [pageFeeds.getFeedEntry('site', { values: { base } })]
  },
}
