import { getQueryParam, isAnyOf, parseUrl } from 'trousse'
import { bigcommerce } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog, category-new-products, category-popular-products, new-products, popular-products, search.
// Handler needed for: featured-products.

const categoryFeedRegex = /^[^?#]*\/rss\.php\?(?:[^#]*&)?categoryid=(?<categoryId>[1-9]\d*)/i

export type BigcommercePage =
  | { kind: 'category'; categoryId: string }
  | { kind: 'search'; query: string }
  | { kind: 'home' }

const feeds = withHintLabels(bigcommerce.feeds)

export const isBigcommerceHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('SHOP_SESSION_TOKEN')
}

// A category url carries only its slug, and rss.php answers a made-up category id with an
// empty feed, so the id comes from the feed link the category page prints.
const getCategoryId = (content: string | undefined): string | undefined => {
  const link = findElement(content, (element) => {
    return element.name === 'link' && categoryFeedRegex.test(element.attribs.href ?? '')
  })

  return link?.attribs.href?.match(categoryFeedRegex)?.groups?.categoryId
}

const getBigcommercePage = (url: string, content: string | undefined): BigcommercePage => {
  const parsedUrl = parseUrl(url)
  const query = getQueryParam(parsedUrl, 'search_query')

  if (isAnyOf(parsedUrl?.pathname, '/search.php') && query) {
    return { kind: 'search', query }
  }

  const categoryId = getCategoryId(content)

  if (categoryId) {
    return { kind: 'category', categoryId }
  }

  return { kind: 'home' }
}

export const bigcommerceHandler: PlatformHandler = {
  match: (_url, content, headers) => {
    return hasMarker(content, headers, { headers: isBigcommerceHeaders })
  },

  resolve: (url, content) => {
    const page = getBigcommercePage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    if (page.kind === 'category') {
      const params = { categoryId: page.categoryId }

      return [
        pageFeeds.getFeedEntry('category-new-products', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('category-new-products', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('category-popular-products', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('category-popular-products', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('new-products', { format: 'rss' }),
        pageFeeds.getFeedEntry('new-products', { format: 'atom' }),
        pageFeeds.getFeedEntry('popular-products', { format: 'rss' }),
        pageFeeds.getFeedEntry('popular-products', { format: 'atom' }),
        pageFeeds.getFeedEntry('featured-products', { format: 'rss' }),
        pageFeeds.getFeedEntry('featured-products', { format: 'atom' }),
        pageFeeds.getFeedEntry('blog', { format: 'rss' }),
        pageFeeds.getFeedEntry('blog', { format: 'atom' }),
      ]
    }

    if (page.kind === 'search') {
      return [
        pageFeeds.getFeedEntry('search', { values: { query: page.query }, format: 'rss' }),
        pageFeeds.getFeedEntry('search', { values: { query: page.query }, format: 'atom' }),
        pageFeeds.getFeedEntry('new-products', { format: 'rss' }),
        pageFeeds.getFeedEntry('new-products', { format: 'atom' }),
        pageFeeds.getFeedEntry('popular-products', { format: 'rss' }),
        pageFeeds.getFeedEntry('popular-products', { format: 'atom' }),
        pageFeeds.getFeedEntry('featured-products', { format: 'rss' }),
        pageFeeds.getFeedEntry('featured-products', { format: 'atom' }),
        pageFeeds.getFeedEntry('blog', { format: 'rss' }),
        pageFeeds.getFeedEntry('blog', { format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('new-products', { format: 'rss' }),
      pageFeeds.getFeedEntry('new-products', { format: 'atom' }),
      pageFeeds.getFeedEntry('popular-products', { format: 'rss' }),
      pageFeeds.getFeedEntry('popular-products', { format: 'atom' }),
      pageFeeds.getFeedEntry('featured-products', { format: 'rss' }),
      pageFeeds.getFeedEntry('featured-products', { format: 'atom' }),
      pageFeeds.getFeedEntry('blog', { format: 'rss' }),
      pageFeeds.getFeedEntry('blog', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
