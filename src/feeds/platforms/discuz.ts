import { discuz, discuzLegacy } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { getMetaContent, hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog, board, site.

const legacyGeneratorRegex = /^Discuz! (?:Archiver )?\d/i

const feeds = withHintLabels(discuz.feeds)
const legacyFeeds = withHintLabels(discuzLegacy.feeds)

export const isDiscuzHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Discuz!')
}

// Discuz! prefixes its cookies per install, as in `K1VB_e732_saltkey`.
export const isDiscuzHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => name.endsWith('_saltkey'))
}

// Discuz! 7 and older print a version without the X, as in `Discuz! 7.2` or `Discuz! 5.5.0 with
// Templates 5.5.0`, or `Discuz! Archiver 7.2` on the archiver, and serve their feeds from `rss.php`
// in the install directory. On them `forum.php?mod=rss` answers 404.
const isLegacyDiscuz = (content: string | undefined): boolean => {
  if (!content) {
    return false
  }

  return legacyGeneratorRegex.test(getMetaContent(content, 'generator') ?? '')
}

export const discuzHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isDiscuzHtml, headers: isDiscuzHeaders })) {
      return false
    }

    return discuz.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content } = {}) => {
    // Discuz! pages sit in the install directory, such as `/forum/`, beside `forum.php` or
    // `rss.php`, except the archiver, served from `archiver/` inside it. The read names that
    // directory as the base.
    const page = discuz.pages.readUrl(url, { isAnyHost: true })

    if (!page) {
      return []
    }

    const { values } = page

    if (isLegacyDiscuz(content)) {
      if (page.key === 'board') {
        return [
          legacyFeeds.getFeedEntry('board', { values }),
          legacyFeeds.getFeedEntry('site', { values }),
        ]
      }

      return [legacyFeeds.getFeedEntry('site', { values })]
    }

    if (page.key === 'board') {
      return [feeds.getFeedEntry('board', { values }), feeds.getFeedEntry('site', { values })]
    }

    if (page.key === 'blog') {
      return [feeds.getFeedEntry('blog', { values }), feeds.getFeedEntry('site', { values })]
    }

    return [feeds.getFeedEntry('site', { values })]
  },
}
