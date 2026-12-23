import { type ComposedUrlHooks, isPresent } from 'trousse'
import { composeDiscoverHooks } from '../../discover/defaults.js'
import type { UriEntry } from '../../types.js'
import type { GuessMethodOptions } from './types.js'
import {
  generatePathUrlCombinations,
  generateUrlCombinations,
  getAncestorPathBases,
  readSectionBaseUrls,
} from './utils.js'

// The Guess method on a base url the hooks already read.
export const readGuessUris = (
  options: GuessMethodOptions,
  hooks: ComposedUrlHooks,
): Array<UriEntry> => {
  const { baseUrl, uris, additionalBaseUrls = [], maxAncestorDepth = 0 } = options
  const { content, sectionNames } = options
  const otherBaseUrls = additionalBaseUrls.map((url) => hooks.resolveTypedUrl(url))
  const baseUrls = [baseUrl, ...otherBaseUrls.filter(isPresent)]

  // Origin-level combinations come first: root-level feeds are the most common case, and the
  // discover-level maxUris cap truncates from the tail.
  const combinations = generateUrlCombinations(baseUrls, uris)
  const pathBases: Array<string> = []

  if (maxAncestorDepth > 0) {
    pathBases.push(...getAncestorPathBases(baseUrl, maxAncestorDepth))
  }

  if (content && sectionNames && sectionNames.length > 0) {
    for (const sectionBase of readSectionBaseUrls(content, baseUrl, sectionNames, hooks)) {
      if (!pathBases.includes(sectionBase)) {
        pathBases.push(sectionBase)
      }
    }
  }

  if (pathBases.length > 0) {
    combinations.push(...generatePathUrlCombinations(pathBases, uris))
  }

  return combinations
}

export const discoverUrisFromGuess = (options: GuessMethodOptions): Array<UriEntry> => {
  const hooks = composeDiscoverHooks(options)
  const baseUrl = hooks.resolveTypedUrl(options.baseUrl)

  // Guesses live under the page's own origin, which a `file:` or `data:` page does not have.
  if (!baseUrl) {
    return []
  }

  return readGuessUris({ ...options, baseUrl }, hooks)
}
