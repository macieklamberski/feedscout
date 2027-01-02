import { naverBlog } from 'urlatlas'
import { naverBlog as naverBlogIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import {
  getMetaLink,
  getReadLink,
  getResponseReadLink,
  type ReadLinkFn,
} from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'naverBlog'

const getProfileImage = (content: string, readLink: ReadLinkFn): string | undefined => {
  const image = getMetaLink(content, 'og:image', readLink)

  // A blog that does not exist carries a generic image.
  if (!image || naverBlogIcons.readUrl(image)?.row.isPlaceholder) {
    return
  }

  return naverBlogIcons.getMainUrl(image) ?? image
}

export const naverBlogHandler: PlatformHandler = {
  match: (url) => {
    return naverBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = naverBlog.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A post page, /{blogId}/{logNo} or /PostView.naver, carries the post image, not the profile
    // image, and the desktop blog page is a frameset without og:image.
    if (page.key !== 'mobile-blog') {
      return [{ platform, id: page.values.blogId, url }]
    }

    if (!content) {
      return []
    }

    const image = getProfileImage(content, getReadLink(url, context))

    if (!image) {
      return []
    }

    return [{ uri: image }]
  },
}

export const naverBlogEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const mobileUrl = naverBlog.pages.buildUrl('mobile-blog', { blogId: ref.id })

  if (!mobileUrl) {
    return []
  }

  const response = await context.fetchFn(mobileUrl)
  const image = getProfileImage(getResponseText(response), getResponseReadLink(response, context))

  if (image) {
    return [image]
  }

  return []
}
