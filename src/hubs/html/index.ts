import type { ResolveUrlFn } from '../../common/types.js'
import { readHtmlLinks } from '../../common/uris/html/index.js'
import { resolveBaseHref } from '../../common/utils.js'
import type { HubResult } from '../discover/types.js'
import { toHubResults } from '../utils.js'

const hubSelector = [{ rel: 'hub' }]
const selfSelector = [{ rel: 'self' }]

const htmlOptions = {
  anchorUris: [],
  anchorIgnoredUris: [],
  anchorLabels: [],
}

export const discoverHubsFromHtml = (
  content: string,
  baseUrl: string,
  resolveUrlFn: ResolveUrlFn,
  topicUrl = baseUrl,
): Array<HubResult> => {
  const hubLinks = readHtmlLinks(content, { ...htmlOptions, linkSelectors: hubSelector })

  if (hubLinks.uris.length === 0) {
    return []
  }

  const selfLinks = readHtmlLinks(content, { ...htmlOptions, linkSelectors: selfSelector })
  const linkBaseUrl = resolveBaseHref(hubLinks.baseHref, baseUrl, resolveUrlFn)

  return toHubResults(hubLinks.uris, selfLinks.uris, topicUrl, resolveUrlFn, linkBaseUrl)
}
