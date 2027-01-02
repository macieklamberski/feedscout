import { execOn } from 'trousse'
import { joomla } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  defaultReadLink,
  getReadLink,
  type ReadLinkFn,
  readPageUrl,
} from '../../common/utils/links.js'
import { hasMarker, isRootOfPage } from '../../common/utils/markers.js'
import { findElement, hasMetaContent, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

const coreScriptRegex = /^(?<rootUrl>[^?#]+)\/includes\/js\/joomla\.javascript\.js/i

const feeds = withHintLabels(joomla.feeds)

// A template or a hosted edition such as MemberClicks rewrites the generator to its own name.
// Joomla 3 and later still print the script options, and Joomla 1.5 loads `joomla.javascript.js`.
// A site that left Joomla can keep its `/media/system/js/` and `/media/jui/js/` scripts.
export const isJoomlaHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (
    hasMetaContent(content, 'generator', 'Joomla!') ||
    content.includes('joomla-script-options')
  ) {
    return true
  }

  const pageUrl = readPageUrl(readLink.baseUrl ?? '', readLink) ?? ''

  // A forum beside a Joomla in `/cms/` loads that script too, so its root has to hold the page.
  const script = findElement(content, (element) => {
    if (element.name !== 'script') {
      return false
    }

    const rootUrl = execOn(coreScriptRegex, readLinkAttribute(element, 'src', readLink))?.groups
      ?.rootUrl

    return rootUrl !== undefined && isRootOfPage(rootUrl, pageUrl)
  })

  return script !== undefined
}

export const joomlaHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isJoomlaHtml }, getReadLink(url, context))) {
      return false
    }

    return joomla.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = joomla.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('view', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rss',
      }),
      pageFeeds.getFeedEntry('view', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'atom',
      }),
    ]
  },
}
