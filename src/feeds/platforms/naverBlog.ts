import { getPathSegments, getQueryParam, isHostOf, parseUrl } from 'trousse'
import { naverBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog.

export type NaverBlogUrl = { kind: 'blog'; blogId: string } | { kind: 'post'; blogId: string }

export const hosts = naverBlog.hosts.exact

const feeds = withHintLabels(naverBlog.feeds)

export const parseNaverBlogUrl = (url: string): NaverBlogUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !isHostOf(parsedUrl, hosts)) {
    return
  }

  const [blogIdOrScript, logNo] = getPathSegments(parsedUrl)

  if (!blogIdOrScript) {
    return
  }

  // A dotted segment is a script such as /PostView.naver, which names the blog in its `blogId`
  // query, and /BlogList.naver names none.
  const blogId = blogIdOrScript.includes('.')
    ? getQueryParam(parsedUrl.searchParams, 'blogId')
    : blogIdOrScript

  if (!blogId) {
    return
  }

  // A script page such as /PostView.naver shows a post, as does /{blogId}/{logNo}.
  if (logNo || blogIdOrScript.includes('.')) {
    return { kind: 'post', blogId }
  }

  return { kind: 'blog', blogId }
}

export const naverBlogHandler: PlatformHandler = {
  match: (url) => {
    return parseNaverBlogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseNaverBlogUrl(url)

    if (!parsed) {
      return []
    }

    return [
      feeds.getFeedEntry('blog', { values: { blogId: parsed.blogId }, format: 'rss' }),
      feeds.getFeedEntry('blog', { values: { blogId: parsed.blogId }, format: 'rdf' }),
      feeds.getFeedEntry('blog', { values: { blogId: parsed.blogId }, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
