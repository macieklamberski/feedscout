import { coerceArray, collapseWhitespace, isAnyOf, isPlainObject, isString } from 'trousse'
import { getJsonLd } from '../common/utils.js'
import type { FeedResult } from './types.js'

type JsonLdNode = Record<string, unknown>

// Schema.org replaced `blogPosts` with `blogPost`.
const postProperties = ['blogPost', 'blogPosts']

// The top-level objects of a page's JSON-LD, with the ones an @graph lists.
const getJsonLdNodes = (content: string): Array<JsonLdNode> => {
  const nodes: Array<JsonLdNode> = []
  const values = getJsonLd(content)

  // The loop also reads the graphs it appends.
  for (const value of values) {
    for (const node of coerceArray(value)) {
      if (isPlainObject(node)) {
        nodes.push(node)
        values.push(node['@graph'])
      }
    }
  }

  return nodes
}

// A page is a feed when its JSON-LD has a Blog that lists at least one post.
// See: https://schema.org/Blog.
export const readJsonLdFeed = (
  content: string,
): Pick<FeedResult, 'title' | 'description'> | undefined => {
  const blog = getJsonLdNodes(content).find((node) => {
    return (
      coerceArray(node['@type']).some((type) => isString(type) && isAnyOf(type, 'Blog')) &&
      postProperties.some((property) => coerceArray(node[property]).some(isPlainObject))
    )
  })

  if (!blog) {
    return
  }

  return {
    title: collapseWhitespace(blog.name),
    description: collapseWhitespace(blog.description),
  }
}
