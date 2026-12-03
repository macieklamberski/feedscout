import { isHostOf } from 'trousse'
import { naverBlog } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

const platform = 'naverBlog'

// The desktop blog.naver.com page is a frameset without og:image.
const mobileHosts = ['m.blog.naver.com']

const getProfileImage = (content: string): string | undefined => {
  const image = getMetaContent(content, 'og:image')

  // A blog that does not exist carries a generic image.
  if (!image || naverBlog.favicons.readUrl(image)?.key === 'placeholder') {
    return
  }

  return naverBlog.favicons.getMainFaviconUrl(image) ?? image
}

export const naverBlogHandler: PlatformHandler = {
  match: (url) => {
    return naverBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = naverBlog.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A post page, /{blogId}/{logNo} or /PostView.naver, carries the post image, not the profile
    // image.
    if (page.key !== 'blog' || !isHostOf(url, mobileHosts)) {
      return [{ platform, id: page.values.blogId, url }]
    }

    if (!content) {
      return []
    }

    const image = getProfileImage(content)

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

  const [mobileHost] = mobileHosts
  const values = { scheme: 'https', host: mobileHost, blogId: ref.id }
  const mobileUrl = naverBlog.pages.buildUrl('blog', values)

  if (!mobileUrl) {
    return []
  }

  const response = await context.fetchFn(mobileUrl)
  const image = getProfileImage(getResponseText(response))

  if (image) {
    return [image]
  }

  return []
}
