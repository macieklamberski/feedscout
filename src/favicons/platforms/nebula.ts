import { isNonEmptyString, parseJson } from 'trousse'
import { nebula } from 'urlatlas'
import { nebula as nebulaFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson, resolveResponseUrl } from '../utils.js'

const platform = 'nebula'

const queryDataMarker = 'window.__QUERY_DATA__'

const assignmentRegex = /^\s*=/
const trailingSemicolonRegex = /;$/

// The page embeds the channel as the content API returns it, and urlatlas holds no row for page
// data, so the page's avatar field is read here.
// biome-ignore lint/suspicious/noExplicitAny: Channel JSON from the page.
const getAvatar = (channel: any): string | undefined => {
  const avatar = channel?.images?.avatar?.src

  if (isNonEmptyString(avatar)) {
    return avatar
  }
}

const getPageAvatar = (content: string | undefined): string | undefined => {
  if (!content) {
    return
  }

  const start = content.indexOf(queryDataMarker)
  const end = content.indexOf('</script>', start)

  if (start === -1 || end === -1) {
    return
  }

  const json = content
    .slice(start + queryDataMarker.length, end)
    .replace(assignmentRegex, '')
    .trim()
    .replace(trailingSemicolonRegex, '')

  // biome-ignore lint/suspicious/noExplicitAny: Query JSON from the page.
  const queryData = parseJson<any>(json)

  // A broken page payload must not hide the content API, which the ref falls back to.
  try {
    for (const query of queryData?.queries ?? []) {
      if (query?.queryKey?.[0] !== 'content') {
        continue
      }

      const avatar = getAvatar(query.state?.data)

      if (avatar) {
        return avatar
      }
    }
  } catch {}
}

export const nebulaHandler: PlatformHandler = {
  match: (url) => {
    return nebula.pages.readUrl(url)?.key === 'channel'
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = nebula.pages.readUrl(url)

    if (page?.key !== 'channel') {
      return []
    }

    const avatar = createReadLink(url, resolveUrlFn)(getPageAvatar(content))

    if (!avatar) {
      return [{ platform, id: page.values.slug, url }]
    }

    return [{ uri: avatar }]
  },
}

export const nebulaEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = nebulaFavicons.getFaviconEntry('api', { values: { slug: ref.id } })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = resolveResponseUrl(value, response, context)

  if (avatar) {
    return [avatar]
  }

  return []
}
