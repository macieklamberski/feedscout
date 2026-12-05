import { sverigesRadio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: program.

export type SverigesRadioUrl =
  | { kind: 'legacyProgram'; programId: string }
  | { kind: 'program'; slug: string }

const feeds = withHintLabels(sverigesRadio.feeds)

export const parseSverigesRadioUrl = (url: string): SverigesRadioUrl | undefined => {
  const page = sverigesRadio.pages.readUrl(url)

  if (!page) {
    return
  }

  // Legacy pages such as /sida/default.aspx?programid={id} name the program by its id alone.
  if (page.key === 'legacy-program') {
    return { kind: 'legacyProgram', programId: page.values.programId }
  }

  return { kind: 'program', slug: page.values.slug }
}

export const sverigesRadioHandler: PlatformHandler = {
  match: (url) => {
    return parseSverigesRadioUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseSverigesRadioUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'legacyProgram') {
      return [
        feeds.getFeedEntry('program', {
          values: { programId: parsed.programId },
          rawValues: sverigesRadio.pages.readUrl(url)?.rawValues,
        }),
      ]
    }

    return [
      feeds.getFeedEntry('program', {
        values: { slug: parsed.slug },
        rawValues: sverigesRadio.pages.readUrl(url)?.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
