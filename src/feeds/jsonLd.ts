import { coerceArray, collapseWhitespace, isPlainObject } from 'trousse'
import { getJsonLdNodes, isJsonLdType } from '../common/uris/jsonLd/index.js'
import type { FeedResult } from './types.js'

const feedTypes = ['DataFeed', 'Blog']
// Schema.org replaced `blogPosts` with `blogPost`, and pages still carry both.
const entryProperties = ['dataFeedElement', 'blogPost', 'blogPosts']

// A page is a feed when its JSON-LD has a DataFeed or a Blog that lists at least one entry.
// See: https://schema.org/DataFeed and https://schema.org/Blog.
export const readJsonLdFeed = (
  content: string,
): Pick<FeedResult, 'title' | 'description'> | undefined => {
  const feed = getJsonLdNodes(content).find((node) => {
    return (
      isJsonLdType(node, feedTypes) &&
      entryProperties.some((property) => coerceArray(node[property]).some(isPlainObject))
    )
  })

  if (!feed) {
    return
  }

  return {
    title: collapseWhitespace(feed.name),
    description: collapseWhitespace(feed.description),
  }
}
