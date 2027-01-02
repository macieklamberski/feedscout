import { producthunt as producthuntIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink } from '../../common/utils/links.js'
import { type ProducthuntUrl, parseProducthuntUrl } from '../../feeds/platforms/producthunt.js'

const braceRegex = /[{}]/
const logoUuidRegex = /"logoUuid":"(?<logoUuid>[^"]+)"/

// The kinds that name a product or a topic, while the rest of the site has no image of its own.
const handledKinds: Array<ProducthuntUrl['kind']> = ['product', 'topic']

// Related products on the page carry a `logoUuid` too, so only the JSON object holding this
// product's slug is read, cut at its braces.
const findLogoUuid = (content: string, slug: string): string | undefined => {
  const slugField = `"slug":"${slug}","name":"`

  for (const fields of content.split(braceRegex)) {
    const slugIndex = fields.indexOf(slugField)

    if (slugIndex === -1) {
      continue
    }

    const nameEnd = fields.indexOf('"', slugIndex + slugField.length)
    const logoUuid = logoUuidRegex.exec(fields.slice(nameEnd + 1))?.groups?.logoUuid

    if (nameEnd !== -1 && logoUuid) {
      return logoUuid
    }
  }
}

export const producthuntHandler: PlatformHandler = {
  match: (url) => {
    const parsed = parseProducthuntUrl(url)

    if (!parsed) {
      return false
    }

    return handledKinds.includes(parsed.kind)
  },

  resolve: (url, { content, ...context } = {}) => {
    const parsed = parseProducthuntUrl(url)

    if (parsed?.kind === 'topic') {
      // The topic image comes in any shape, and imgix crops it to a square. The topics index and a
      // missing topic carry the generic share image, which reads as a placeholder.
      const image = getMetaLink(content ?? '', 'og:image', getReadLink(url, context))

      if (!image || producthuntIcons.readUrl(image)?.row.isPlaceholder) {
        return []
      }

      const uri = producthuntIcons.getMainUrl(image)

      if (!uri) {
        return []
      }

      return [{ uri }]
    }

    if (parsed?.kind !== 'product' || !content) {
      return []
    }

    const logoUuid = findLogoUuid(content, parsed.slug)
    const uri = producthuntIcons.buildUrl('product', { logoUuid })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
