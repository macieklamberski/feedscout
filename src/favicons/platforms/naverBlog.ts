import { naverBlog } from 'urlatlas'
import { naverBlog as naverBlogFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink, type ReadLinkFn } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'naverBlog'

const getProfileImage = (content: string, readLink: ReadLinkFn): string | undefined => {
  const image = getMetaLink(content, 'og:image', readLink)

  // A blog that does not exist carries a generic image.
  if (!image || naverBlogFavicons.readUrl(image)?.key === 'placeholder') {
    return
  }

  return naverBlogFavicons.getMainFaviconUrl(image) ?? image
}

export const naverBlogHandler: PlatformHandler = {
  match: (url) => {
    return naverBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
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

    const image = getProfileImage(content, createReadLink(url, resolveUrlFn))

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
  const image = getProfileImage(
    getResponseText(response),
    createReadLink(mobileUrl, context.resolveUrlFn),
  )

  if (image) {
    return [image]
  }

  return []
}
