import { parseOpml } from 'feedsmith'
import type { DiscoverExtractFn } from '../common/types.js'
import { isSuccessfulStatus } from '../common/utils/fetch.js'
import type { BlogrollResult } from './types.js'

export const defaultExtractFn: DiscoverExtractFn<BlogrollResult> = ({ content, url, status }) => {
  if (!content || !isSuccessfulStatus(status)) {
    return { url, isValid: false }
  }

  try {
    const opml = parseOpml(content)

    return {
      url,
      isValid: true,
      title: opml.head?.title,
    }
  } catch {}

  return { url, isValid: false }
}
