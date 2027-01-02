import { exblog } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import {
  getMetaLink,
  getReadLink,
  getResponseReadLink,
  type ReadLinkFn,
} from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'exblog'

// A blog without a logo omits the meta, so no generic image reaches it.
const parseLogo = (html: string, readLink: ReadLinkFn): Array<string> => {
  const logo = getMetaLink(html, 'exblog:logo_url', readLink)

  if (!logo) {
    return []
  }

  return [logo]
}

export const exblogHandler: PlatformHandler = {
  match: (url) => {
    return exblog.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = exblog.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (!content) {
      return [{ platform, id: page.values.blog, url }]
    }

    return parseLogo(content, getReadLink(url, context)).map((uri) => ({ uri }))
  },
}

export const exblogEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const values = exblog.pages.readUrl(ref.url)?.values
  const blogUrl = values ? exblog.pages.buildUrl('blog', values) : undefined

  if (!blogUrl) {
    return []
  }

  const response = await context.fetchFn(blogUrl)

  return parseLogo(getResponseText(response), getResponseReadLink(response, context))
}
