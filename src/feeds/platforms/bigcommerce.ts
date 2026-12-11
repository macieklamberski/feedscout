import { bigcommerce } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog, category-new-products, category-popular-products, new-products, popular-products, search.
// Handler needed for: featured-products.

export type BigcommercePage =
  | { kind: 'category'; categoryId: string }
  | { kind: 'search'; query: string }
  | { kind: 'home' }

const feeds = withHintLabels(bigcommerce.feeds)

export const isBigcommerceHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('SHOP_SESSION_TOKEN')
}

const readCategoryFeed = (
  href: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const feedUrl = href && repairAndResolveUrl(href, url, resolveUrlFn)
  const feed = feedUrl ? bigcommerce.feeds.readUrl(feedUrl, { isAnyHost: true }) : undefined

  if (feed?.key !== 'category-new-products' && feed?.key !== 'category-popular-products') {
    return
  }

  return feed.values.categoryId
}

// A category url carries only its slug, and rss.php answers a made-up category id with an
// empty feed, so the id comes from the feed link the category page prints.
const getCategoryId = (
  content: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      readCategoryFeed(element.attribs.href, url, resolveUrlFn) !== undefined
    )
  })

  return readCategoryFeed(link?.attribs.href, url, resolveUrlFn)
}

const getBigcommercePage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): BigcommercePage => {
  const page = bigcommerce.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'search' && page.values.query) {
    return { kind: 'search', query: page.values.query }
  }

  const categoryId = getCategoryId(content, url, resolveUrlFn)

  if (categoryId) {
    return { kind: 'category', categoryId }
  }

  return { kind: 'home' }
}

export const bigcommerceHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { headers: isBigcommerceHeaders }, url)
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getBigcommercePage(url, content, resolveUrlFn)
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
      const rawValues = bigcommerce.pages.readUrl(url, { isAnyHost: true })?.rawValues

      return [
        pageFeeds.getFeedEntry('search', {
          values: { query: page.query },
          rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('search', {
          values: { query: page.query },
          rawValues,
          format: 'atom',
        }),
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
