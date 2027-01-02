import { readHtmlLinks } from '../../common/uris/html/index.js'
import { resolveBaseHref } from '../../common/utils/links.js'
import type { HubResult } from '../discover/types.js'
import { type HubMethodOptions, toHubResults } from '../utils.js'

const hubSelector = [{ rel: 'hub' }]
const selfSelector = [{ rel: 'self' }]

const htmlOptions = {
  anchorUris: [],
  anchorIgnoredUris: [],
  anchorLabels: [],
}

export const discoverHubsFromHtml = (
  content: string,
  { baseUrl, topicUrl = baseUrl, resolveUrlFn }: HubMethodOptions,
): Array<HubResult> => {
  const hubLinks = readHtmlLinks(content, { ...htmlOptions, linkSelectors: hubSelector })

  if (hubLinks.uris.length === 0) {
    return []
  }

  const selfLinks = readHtmlLinks(content, { ...htmlOptions, linkSelectors: selfSelector })
  const linkBaseUrl = resolveBaseHref(hubLinks.baseHref, baseUrl, resolveUrlFn)

  return toHubResults(hubLinks.uris, selfLinks.uris, {
    baseUrl: linkBaseUrl,
    topicUrl,
    resolveUrlFn,
  })
}
